package com.uav.platform.dao.impl;

import com.uav.platform.dao.IMailOtpSettingsDao;
import com.uav.platform.dao.base.HibernateGenericDao;
import com.uav.platform.entity.MailOtpSettings;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Repository;

@Repository
public class MailOtpSettingsDaoImpl extends HibernateGenericDao<Integer, MailOtpSettings>
        implements IMailOtpSettingsDao {

    public MailOtpSettingsDaoImpl(final EntityManager entityManager) {
        super(MailOtpSettings.class, entityManager);
    }
}
