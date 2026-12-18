package com.uav.platform.dao.impl;

import com.uav.platform.dao.ICustomerBillingProfileDao;
import com.uav.platform.dao.base.HibernateGenericDao;
import com.uav.platform.entity.CustomerBillingProfile;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Repository;

@Repository
public class CustomerBillingProfileDaoImpl extends HibernateGenericDao<Long, CustomerBillingProfile>
        implements ICustomerBillingProfileDao {

    public CustomerBillingProfileDaoImpl(final EntityManager entityManager) {
        super(CustomerBillingProfile.class, entityManager);
    }
}
