package com.uav.platform.dao;

import com.uav.platform.dao.base.IGenericDao;
import com.uav.platform.dto.record.NearLimitQuotaRow;
import com.uav.platform.dto.record.PlanUsageSummaryRow;
import com.uav.platform.entity.UserQuota;

import org.springframework.data.domain.Pageable;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface IUserQuotaDao extends IGenericDao<Long, UserQuota> {
    Optional<UserQuota> findByUserId(Long userId);

    void deleteByUserId(Long userId);

    List<Long> dueForRollover(LocalDateTime now, Pageable pageable);

    List<PlanUsageSummaryRow> usageByPlan(
            LocalDateTime now, LocalDateTime soon, double nearLimitRatio);

    List<NearLimitQuotaRow> nearLimit(double nearLimitRatio, Pageable pageable);

    /**
     * Pushes a plan's edited limits to every quota on it. Flight hours only move where they still
     * equal the old plan value, so a per-account override set by an admin survives.
     */
    void syncPlanLimits(Long planId, double oldHours, double newHours, int newUavs);
}
