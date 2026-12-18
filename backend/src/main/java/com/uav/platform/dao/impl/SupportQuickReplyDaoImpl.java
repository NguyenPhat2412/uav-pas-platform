package com.uav.platform.dao.impl;

import com.uav.platform.dao.ISupportQuickReplyDao;
import com.uav.platform.dao.base.HibernateGenericDao;
import com.uav.platform.entity.SupportQuickReply;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class SupportQuickReplyDaoImpl extends HibernateGenericDao<Long, SupportQuickReply>
        implements ISupportQuickReplyDao {

    public SupportQuickReplyDaoImpl(final EntityManager entityManager) {
        super(SupportQuickReply.class, entityManager);
    }

    @Override
    public List<SupportQuickReply> findAllByOrderBySortOrderAscIdAsc() {
        return hql("select e from SupportQuickReply e order by e.sortOrder asc, e.id asc")
                .getResultList();
    }
}
