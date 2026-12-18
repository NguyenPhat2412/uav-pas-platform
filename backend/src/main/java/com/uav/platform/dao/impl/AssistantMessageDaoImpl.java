package com.uav.platform.dao.impl;

import com.uav.platform.dao.IAssistantMessageDao;
import com.uav.platform.dao.base.HibernateGenericDao;
import com.uav.platform.entity.AssistantMessage;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class AssistantMessageDaoImpl extends HibernateGenericDao<Long, AssistantMessage>
        implements IAssistantMessageDao {

    public AssistantMessageDaoImpl(final EntityManager entityManager) {
        super(AssistantMessage.class, entityManager);
    }

    @Override
    public List<AssistantMessage> findByConversationIdOrderByIdAsc(Long conversationId) {
        return hql("select e from AssistantMessage e where e.conversationId = :conversationId order by e.id asc")
                .setParameter("conversationId", conversationId)
                .getResultList();
    }
}
