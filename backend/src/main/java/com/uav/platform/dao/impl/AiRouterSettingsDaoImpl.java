package com.uav.platform.dao.impl;

import com.uav.platform.dao.IAiRouterSettingsDao;
import com.uav.platform.dao.base.HibernateGenericDao;
import com.uav.platform.entity.AiRouterSettings;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Repository;

@Repository
public class AiRouterSettingsDaoImpl extends HibernateGenericDao<Short, AiRouterSettings>
        implements IAiRouterSettingsDao {

    public AiRouterSettingsDaoImpl(final EntityManager entityManager) {
        super(AiRouterSettings.class, entityManager);
    }
}
