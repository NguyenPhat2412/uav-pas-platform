package com.uav.platform.service.impl;

import static com.uav.platform.common.constant.TimeConstants.BUSINESS_ZONE;

import com.uav.platform.common.dto.response.PageResponse;
import com.uav.platform.dao.IMaintenanceScheduleDao;
import com.uav.platform.dao.IMissionDao;
import com.uav.platform.dao.IRepairOrderDao;
import com.uav.platform.dao.IUavDao;
import com.uav.platform.dao.IUavStatusHistoryDao;
import com.uav.platform.dao.base.HibernateSpecification;
import com.uav.platform.dto.request.*;
import com.uav.platform.dto.response.*;
import com.uav.platform.entity.MaintenanceSchedule;
import com.uav.platform.entity.RepairMaterial;
import com.uav.platform.entity.RepairOrder;
import com.uav.platform.entity.Uav;
import com.uav.platform.entity.UavStatusHistory;
import com.uav.platform.enums.AuditAction;
import com.uav.platform.enums.DueStatus;
import com.uav.platform.enums.MissionStatus;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.enums.RepairStatus;
import com.uav.platform.enums.UavStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.MaintenanceMapper;
import com.uav.platform.service.AuditLogService;
import com.uav.platform.service.MaintenanceService;

import lombok.RequiredArgsConstructor;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.validation.annotation.Validated;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.EnumSet;

/** All writes take the UAV lock before schedule/order locks. No mission row is locked here. */
@Service
@Validated
@Transactional
@RequiredArgsConstructor
public class MaintenanceServiceImpl implements MaintenanceService {
    private static final EnumSet<RepairStatus> ACTIVE =
            EnumSet.of(RepairStatus.OPEN, RepairStatus.IN_PROGRESS);
    private static final EnumSet<MissionStatus> TERMINAL =
            EnumSet.of(
                    MissionStatus.COMPLETED,
                    MissionStatus.CANCELLED,
                    MissionStatus.REJECTED,
                    MissionStatus.FAILED);
    private final IMaintenanceScheduleDao schedules;
    private final IRepairOrderDao orders;
    private final IUavDao uavs;
    private final IMissionDao missions;
    private final IUavStatusHistoryDao history;
    private final AuditLogService audit;
    private final MaintenanceMapper maintenanceMapper;

    @Autowired(required = false)
    private NotificationBroadcastOperations notificationBroadcast;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<MaintenanceScheduleResponse> schedules(
            MaintenanceScheduleQueryRequest request, Pageable page) {
        Long uavId = request.uavId();
        DueStatus dueStatus = request.dueStatus();
        LocalDate today = LocalDate.now(BUSINESS_ZONE);
        HibernateSpecification<MaintenanceSchedule> spec =
                (r, q, b) -> {
                    var p = new java.util.ArrayList<jakarta.persistence.criteria.Predicate>();
                    if (uavId != null) p.add(b.equal(r.get("uav").get("id"), uavId));
                    if (dueStatus == DueStatus.PAUSED) p.add(b.isFalse(r.get("active")));
                    else if (dueStatus != null) {
                        p.add(b.isTrue(r.get("active")));
                        p.add(
                                switch (dueStatus) {
                                    case DUE -> b.equal(r.get("nextDueDate"), today);
                                    case OVERDUE -> b.lessThan(r.get("nextDueDate"), today);
                                    default -> b.greaterThan(r.get("nextDueDate"), today);
                                });
                    }
                    return b.and(p.toArray(jakarta.persistence.criteria.Predicate[]::new));
                };
        return PageResponse.from(
                schedules.findAll(spec, page), s -> maintenanceMapper.toScheduleResponse(s, today));
    }

    @Override
    public MaintenanceScheduleResponse createSchedule(
            CreateMaintenanceScheduleRequest r, String actor) {
        Uav uav = lockUav(r.uavId());
        var s =
                schedules.save(
                        MaintenanceScheduleOperations.create(
                                uav, r.title().trim(), r.intervalDays(), r.nextDueDate()));
        audit("MAINTENANCE_SCHEDULE", s.getId(), "CREATED", actor);
        schedules.flush();
        return scheduleResponse(s);
    }

    @Override
    public MaintenanceScheduleResponse updateSchedule(
            Long id, UpdateMaintenanceScheduleRequest r, String actor) {
        lockUav(
                schedules
                        .findUavId(id)
                        .orElseThrow(
                                () -> SystemException.notFound("MAINTENANCE_SCHEDULE_NOT_FOUND")));
        var s = lockSchedule(id);
        checkVersion(s.getVersion(), r.expectedVersion());
        if (orders.existsByScheduleIdAndStatusIn(id, ACTIVE))
            throw SystemException.conflict("MAINTENANCE_SCHEDULE_HAS_ACTIVE_ORDER");
        MaintenanceScheduleOperations.update(
                s, r.title().trim(), r.intervalDays(), r.nextDueDate(), r.active());
        audit("MAINTENANCE_SCHEDULE", id, r.active() ? "UPDATED" : "PAUSED", actor);
        schedules.flush();
        return scheduleResponse(s);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<RepairOrderResponse> orders(
            RepairOrderQueryRequest request, Pageable page) {
        Long uavId = request.uavId();
        RepairStatus status = request.status();
        HibernateSpecification<RepairOrder> spec =
                (r, q, b) ->
                        b.and(
                                uavId == null
                                        ? b.conjunction()
                                        : b.equal(r.get("uav").get("id"), uavId),
                                status == null
                                        ? b.conjunction()
                                        : b.equal(r.get("status"), status));
        return PageResponse.from(orders.findAll(spec, page), maintenanceMapper::toOrderResponse);
    }

    @Override
    @Transactional(readOnly = true)
    public RepairOrderResponse order(Long id) {
        return maintenanceMapper.toOrderResponse(
                orders.findById(id)
                        .orElseThrow(
                                () -> SystemException.notFound("MAINTENANCE_ORDER_NOT_FOUND")));
    }

    @Override
    public RepairOrderResponse createOrder(CreateRepairOrderRequest r, String actor) {
        Uav uav = lockUav(r.uavId());
        if (orders.existsByUavIdAndStatusIn(uav.getId(), ACTIVE))
            throw SystemException.conflict("MAINTENANCE_UAV_HAS_ACTIVE_ORDER");
        MaintenanceSchedule schedule = r.scheduleId() == null ? null : lockSchedule(r.scheduleId());
        if (schedule != null && !schedule.getUav().getId().equals(uav.getId()))
            throw SystemException.conflict("MAINTENANCE_SCHEDULE_UAV_MISMATCH");
        if (schedule != null && !schedule.isActive())
            throw SystemException.conflict("MAINTENANCE_SCHEDULE_PAUSED");
        var o =
                orders.save(
                        RepairOrderOperations.create(
                                uav,
                                schedule,
                                r.title().trim(),
                                trim(r.description()),
                                r.plannedDate(),
                                r.technicianName().trim()));
        audit("REPAIR_ORDER", o.getId(), "CREATED", actor);
        orders.flush();
        if (notificationBroadcast != null) {
            notificationBroadcast.notifyOperationsStaff(
                    actor,
                    "Phiếu sửa chữa mới: " + o.getTitle(),
                    "UAV " + uav.getSerialNumber() + " đã mở phiếu bảo trì kỹ thuật.",
                    NotificationType.SYSTEM,
                    "MAINTENANCE",
                    o.getId());
        }
        return maintenanceMapper.toOrderResponse(o);
    }

    @Override
    public RepairOrderResponse updateOrder(Long id, UpdateRepairOrderRequest r, String actor) {
        var o = lockOrder(id);
        checkVersion(o.getVersion(), r.expectedVersion());
        requireEditable(o);
        RepairOrderOperations.update(
                o,
                r.title().trim(),
                trim(r.description()),
                r.plannedDate(),
                r.technicianName().trim());
        return finish(o, "UPDATED", actor);
    }

    @Override
    public RepairOrderResponse materials(Long id, UpdateRepairMaterialsRequest r, String actor) {
        var o = lockOrder(id);
        checkVersion(o.getVersion(), r.expectedVersion());
        requireEditable(o);
        RepairOrderOperations.replaceMaterials(
                o,
                r.items().stream()
                        .map(
                                m ->
                                        new RepairMaterial(
                                                o,
                                                m.name().trim(),
                                                m.unit().trim(),
                                                m.quantity(),
                                                m.unitPrice()))
                        .toList());
        return finish(
                o,
                "MATERIALS_UPDATED lines="
                        + r.items().size()
                        + " totalVND="
                        + RepairOrderOperations.totalMaterialCost(o).toPlainString(),
                actor);
    }

    @Override
    public RepairOrderResponse start(Long id, RepairOrderVersionRequest r, String actor) {
        var o = lockOrder(id);
        checkVersion(o.getVersion(), r.expectedVersion());
        requireStatus(o, RepairStatus.OPEN);
        Uav uav = o.getUav();
        requireIdle(uav);
        if (!EnumSet.of(UavStatus.AVAILABLE, UavStatus.INACTIVE, UavStatus.MAINTENANCE)
                .contains(uav.getStatus()))
            throw SystemException.conflict("UAV_HAS_ACTIVE_MISSION");
        UavStatus before = uav.getStatus();
        if (before != UavStatus.MAINTENANCE) UavOperations.markMaintenance(uav);
        RepairOrderOperations.start(o, LocalDateTime.now(BUSINESS_ZONE));
        history.save(
                new UavStatusHistory(
                        uav,
                        before,
                        UavStatus.MAINTENANCE,
                        "Repair order #" + id + " started",
                        actor));
        RepairOrderResponse res = finish(o, "STARTED", actor);
        if (notificationBroadcast != null) {
            notificationBroadcast.notifyOperationsStaff(
                    actor,
                    "Bắt đầu bảo trì UAV " + uav.getSerialNumber(),
                    "Phiếu #"
                            + o.getId()
                            + " ("
                            + o.getTitle()
                            + ") đã chuyển trạng thái ĐANG SỬA CHỮA.",
                    NotificationType.SYSTEM,
                    "MAINTENANCE",
                    o.getId());
        }
        return res;
    }

    @Override
    public RepairOrderResponse complete(Long id, CompleteRepairOrderRequest r, String actor) {
        var o = lockOrder(id);
        checkVersion(o.getVersion(), r.expectedVersion());
        requireStatus(o, RepairStatus.IN_PROGRESS);
        Uav uav = o.getUav();
        requireIdle(uav);
        if (uav.getStatus() != UavStatus.MAINTENANCE)
            throw SystemException.conflict("MAINTENANCE_UAV_STATE_CHANGED");
        LocalDateTime now = LocalDateTime.now(BUSINESS_ZONE);
        RepairOrderOperations.complete(o, now, r.inspectionNotes().trim());
        uav.setStatus(UavStatus.AVAILABLE);
        history.save(
                new UavStatusHistory(
                        uav,
                        UavStatus.MAINTENANCE,
                        UavStatus.AVAILABLE,
                        "Repair order #" + id + " completed",
                        actor));
        if (o.getSchedule() != null) {
            var schedule = lockSchedule(o.getSchedule().getId());
            MaintenanceScheduleOperations.completedOn(schedule, now.toLocalDate());
            audit("MAINTENANCE_SCHEDULE", schedule.getId(), "ADVANCED order=" + id, actor);
        }
        RepairOrderResponse res = finish(o, "COMPLETED", actor);
        if (notificationBroadcast != null) {
            notificationBroadcast.notifyOperationsStaff(
                    actor,
                    "Hoàn tất bảo trì UAV " + uav.getSerialNumber(),
                    "Phiếu #" + o.getId() + " hoàn tất — UAV đã sẵn sàng vận hành trở lại.",
                    NotificationType.SYSTEM,
                    "MAINTENANCE",
                    o.getId());
        }
        return res;
    }

    @Override
    public RepairOrderResponse cancel(Long id, CancelRepairOrderRequest r, String actor) {
        var o = lockOrder(id);
        checkVersion(o.getVersion(), r.expectedVersion());
        requireEditable(o);
        // Cancellation deliberately never releases a UAV or removes recorded costs.
        RepairOrderOperations.cancel(o, LocalDateTime.now(BUSINESS_ZONE), r.reason().trim());
        RepairOrderResponse res = finish(o, "CANCELLED", actor);
        if (notificationBroadcast != null) {
            notificationBroadcast.notifyOperationsStaff(
                    actor,
                    "Đã hủy phiếu sửa chữa #" + o.getId(),
                    "Phiếu \"" + o.getTitle() + "\" đã bị hủy. Lý do: " + r.reason().trim(),
                    NotificationType.SYSTEM,
                    "MAINTENANCE",
                    o.getId());
        }
        return res;
    }

    private Uav lockUav(Long id) {
        Uav uav =
                uavs.findByIdForUpdate(id)
                        .orElseThrow(() -> SystemException.notFound("UAV_NOT_FOUND"));
        uavs.refresh(uav);
        return uav;
    }

    private MaintenanceSchedule lockSchedule(Long id) {
        var s =
                schedules
                        .findForUpdate(id)
                        .orElseThrow(
                                () -> SystemException.notFound("MAINTENANCE_SCHEDULE_NOT_FOUND"));
        schedules.refresh(s);
        return s;
    }

    private RepairOrder lockOrder(Long id) {
        lockUav(
                orders.findUavId(id)
                        .orElseThrow(
                                () -> SystemException.notFound("MAINTENANCE_ORDER_NOT_FOUND")));
        var o =
                orders.findForUpdate(id)
                        .orElseThrow(() -> SystemException.notFound("MAINTENANCE_ORDER_NOT_FOUND"));
        orders.refresh(o);
        return o;
    }

    private void requireIdle(Uav uav) {
        if (uav.getStatus() == UavStatus.ASSIGNED
                || uav.getStatus() == UavStatus.IN_USE
                || missions.existsByUavIdAndStatusNotIn(uav.getId(), TERMINAL))
            throw SystemException.conflict("UAV_HAS_ACTIVE_MISSION");
    }

    private void checkVersion(long version, Long expected) {
        if (expected == null || expected != version)
            throw SystemException.conflict("MAINTENANCE_VERSION_CHANGED");
    }

    private void requireEditable(RepairOrder o) {
        if (!ACTIVE.contains(o.getStatus()))
            throw SystemException.conflict("MAINTENANCE_ORDER_TERMINAL");
    }

    private void requireStatus(RepairOrder o, RepairStatus status) {
        if (o.getStatus() != status)
            throw SystemException.conflict("MAINTENANCE_ORDER_INVALID_STATE");
    }

    private String trim(String value) {
        return value == null ? null : value.trim();
    }

    private MaintenanceScheduleResponse scheduleResponse(MaintenanceSchedule s) {
        return maintenanceMapper.toScheduleResponse(s, LocalDate.now(BUSINESS_ZONE));
    }

    private void audit(String type, Long id, String action, String actor) {
        audit.record(null, actor, AuditAction.UPDATE, type, id.toString(), action);
    }

    private RepairOrderResponse finish(RepairOrder o, String action, String actor) {
        audit("REPAIR_ORDER", o.getId(), action, actor);
        orders.flush();
        return maintenanceMapper.toOrderResponse(o);
    }
}
