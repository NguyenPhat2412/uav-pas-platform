package com.uav.platform.dao.impl;

import com.uav.platform.dao.IMcpApiKeyDao;
import com.uav.platform.dao.base.HibernateGenericDao;
import com.uav.platform.entity.McpApiKey;
import com.uav.platform.enums.McpPortalScope;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public class McpApiKeyDaoImpl extends HibernateGenericDao<Long, McpApiKey>
        implements IMcpApiKeyDao {

    public McpApiKeyDaoImpl(final EntityManager entityManager) {
        super(McpApiKey.class, entityManager);
    }

    @Override
    public Optional<McpApiKey> findByKeyHash(String keyHash) {
        return hql("select e from McpApiKey e where e.keyHash = :keyHash")
                .setParameter("keyHash", keyHash)
                .uniqueResultOptional();
    }

    @Override
    public List<McpApiKey> findByUserIdAndPortalOrderByCreatedAtDescIdDesc(
            Long userId, McpPortalScope portal) {
        return hql("select e from McpApiKey e where e.userId = :userId and e.portal = :portal"
                        + " order by e.createdAt desc, e.id desc")
                .setParameter("userId", userId)
                .setParameter("portal", portal)
                .getResultList();
    }

    @Override
    public List<McpApiKey> findByUserIdOrderByCreatedAtDescIdDesc(Long userId) {
        return hql("select e from McpApiKey e where e.userId = :userId"
                        + " order by e.createdAt desc, e.id desc")
                .setParameter("userId", userId)
                .getResultList();
    }

    @Override
    public List<McpApiKey> findAllByOrderByCreatedAtDescIdDesc() {
        return hql("select e from McpApiKey e order by e.createdAt desc, e.id desc")
                .getResultList();
    }

    @Override
    public int touch(Long id, LocalDateTime now, LocalDateTime threshold) {
        return hqlMutation(
                        "update McpApiKey k set k.lastUsedAt = :now where k.id = :id"
                                + " and (k.lastUsedAt is null or k.lastUsedAt < :threshold)")
                .setParameter("id", id)
                .setParameter("now", now)
                .setParameter("threshold", threshold)
                .executeUpdate();
    }
}
