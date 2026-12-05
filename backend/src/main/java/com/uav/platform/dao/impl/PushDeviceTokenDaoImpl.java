package com.uav.platform.dao.impl;

import com.uav.platform.dao.IPushDeviceTokenDao;
import com.uav.platform.dao.base.HibernateGenericDao;
import com.uav.platform.entity.PushDeviceToken;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class PushDeviceTokenDaoImpl extends HibernateGenericDao<Long, PushDeviceToken>
        implements IPushDeviceTokenDao {

    public PushDeviceTokenDaoImpl(final EntityManager entityManager) {
        super(PushDeviceToken.class, entityManager);
    }

    @Override
    public Optional<PushDeviceToken> findByToken(String token) {
        return hql("select e from PushDeviceToken e where e.token = :token")
                .setParameter("token", token)
                .uniqueResultOptional();
    }

    @Override
    public List<PushDeviceToken> findByUserIdAndActiveTrue(Long userId) {
        return hql("select e from PushDeviceToken e where e.user.id = :userId and e.active = true")
                .setParameter("userId", userId)
                .getResultList();
    }

    @Override
    public void deleteByUserId(Long userId) {
        hqlMutation("delete from PushDeviceToken e where e.user.id = :userId")
                .setParameter("userId", userId)
                .executeUpdate();
    }
}
