package com.uav.platform.dao.impl;

import com.uav.platform.dao.IUavStatusHistoryDao;
import com.uav.platform.dao.base.HibernateGenericDao;
import com.uav.platform.entity.UavStatusHistory;
import com.uav.platform.enums.*;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Repository;

@Repository
public class UavStatusHistoryDaoImpl extends HibernateGenericDao<Long, UavStatusHistory>
        implements IUavStatusHistoryDao {

    public UavStatusHistoryDaoImpl(final EntityManager entityManager) {
        super(UavStatusHistory.class, entityManager);
    }
}
