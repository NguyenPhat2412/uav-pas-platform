package com.uav.platform.dao.impl;

import com.uav.platform.dao.ISupportMessageDao;
import com.uav.platform.dao.base.HibernateGenericDao;
import com.uav.platform.dto.record.IdCountRow;
import com.uav.platform.entity.SupportMessage;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;

@Repository
public class SupportMessageDaoImpl extends HibernateGenericDao<Long, SupportMessage>
        implements ISupportMessageDao {

    public SupportMessageDaoImpl(final EntityManager entityManager) {
        super(SupportMessage.class, entityManager);
    }

    @Override
    public List<SupportMessage> findByThreadIdOrderByCreatedAtAscIdAsc(Long threadId) {
        return hql("select e from SupportMessage e where e.threadId = :threadId order by e.createdAt asc, e.id asc")
                .setParameter("threadId", threadId)
                .getResultList();
    }

    @Override
    public List<SupportMessage> findBySenderRoleAndDeliveredAtIsNull(String senderRole) {
        return hql("select e from SupportMessage e where e.senderRole = :senderRole and e.deliveredAt is null")
                .setParameter("senderRole", senderRole)
                .getResultList();
    }

    @Override
    public long countByThreadId(Long threadId) {
        Long v =
                hql(
                                "select count(e) from SupportMessage e where e.threadId = :threadId",
                                Long.class)
                        .setParameter("threadId", threadId)
                        .getSingleResult();
        return v == null ? 0L : v;
    }

    @Override
    public List<IdCountRow> countGroupedByThreadIds(Collection<Long> threadIds) {
        if (isEmpty(threadIds)) return List.of();
        return hql(
                        "select new com.uav.platform.dto.record.IdCountRow(m.threadId, count(m))"
                                + " from SupportMessage m where m.threadId in :threadIds group by m.threadId",
                        IdCountRow.class)
                .setParameter("threadIds", threadIds)
                .getResultList();
    }

    @Override
    public void deleteByThreadId(Long threadId) {
        hqlMutation("delete from SupportMessage e where e.threadId = :threadId")
                .setParameter("threadId", threadId)
                .executeUpdate();
    }
}
