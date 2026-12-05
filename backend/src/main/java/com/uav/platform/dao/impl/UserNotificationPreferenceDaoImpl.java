package com.uav.platform.dao.impl;

import com.uav.platform.dao.IUserNotificationPreferenceDao;
import com.uav.platform.dao.base.HibernateGenericDao;
import com.uav.platform.entity.UserNotificationPreference;
import com.uav.platform.enums.NotificationModuleCode;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class UserNotificationPreferenceDaoImpl
        extends HibernateGenericDao<Long, UserNotificationPreference>
        implements IUserNotificationPreferenceDao {

    public UserNotificationPreferenceDaoImpl(final EntityManager entityManager) {
        super(UserNotificationPreference.class, entityManager);
    }

    @Override
    public List<UserNotificationPreference> findByUserId(Long userId) {
        return hql("select e from UserNotificationPreference e where e.user.id = :userId")
                .setParameter("userId", userId)
                .getResultList();
    }

    @Override
    public Optional<UserNotificationPreference> findByUserIdAndModuleCode(
            Long userId, NotificationModuleCode moduleCode) {
        return hql("select e from UserNotificationPreference e where e.user.id = :userId and e.moduleCode = :moduleCode")
                .setParameter("userId", userId)
                .setParameter("moduleCode", moduleCode)
                .uniqueResultOptional();
    }
}
