package com.uav.platform.dao;

import com.uav.platform.dao.base.IGenericDao;
import com.uav.platform.entity.Notification;
import com.uav.platform.enums.NotificationModuleCode;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDateTime;
import java.util.List;

public interface INotificationDao extends IGenericDao<Long, Notification> {
    Page<Notification> findByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    long countByUserIdAndIsReadFalse(Long userId);

    List<Notification> findByUserIdAndIsReadFalseOrderByCreatedAtDesc(Long userId);

    boolean existsByUserIdAndModuleCodeAndCreatedAtAfter(
            Long userId, NotificationModuleCode moduleCode, LocalDateTime cutoff);

    boolean existsByUserIdAndModuleCodeAndReferenceTypeAndReferenceIdAndCreatedAtAfter(
            Long userId,
            NotificationModuleCode moduleCode,
            String referenceType,
            Long referenceId,
            LocalDateTime cutoff);

    void markAllAsReadForUser(Long userId);
}
