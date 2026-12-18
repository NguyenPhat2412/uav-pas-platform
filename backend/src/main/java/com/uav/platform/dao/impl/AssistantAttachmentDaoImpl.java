package com.uav.platform.dao.impl;

import com.uav.platform.dao.IAssistantAttachmentDao;
import com.uav.platform.dao.base.HibernateGenericDao;
import com.uav.platform.entity.AssistantAttachment;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;

@Repository
public class AssistantAttachmentDaoImpl extends HibernateGenericDao<Long, AssistantAttachment>
        implements IAssistantAttachmentDao {

    public AssistantAttachmentDaoImpl(final EntityManager entityManager) {
        super(AssistantAttachment.class, entityManager);
    }

    @Override
    public List<AssistantAttachment> findByMessageIdInOrderByIdAsc(Collection<Long> messageIds) {
        if (isEmpty(messageIds)) return List.of();
        return hql("select e from AssistantAttachment e where e.messageId in :messageIds order by e.id asc")
                .setParameter("messageIds", messageIds)
                .getResultList();
    }
}
