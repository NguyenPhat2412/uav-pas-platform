package com.uav.platform.dao.impl;

import com.uav.platform.dao.IAuditLogDao;
import com.uav.platform.dao.base.HibernateGenericDao;
import com.uav.platform.entity.AuditLog;
import com.uav.platform.enums.*;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Repository;

@Repository
public class AuditLogDaoImpl extends HibernateGenericDao<Long, AuditLog> implements IAuditLogDao {

    public AuditLogDaoImpl(final EntityManager entityManager) {
        super(AuditLog.class, entityManager);
    }
}
