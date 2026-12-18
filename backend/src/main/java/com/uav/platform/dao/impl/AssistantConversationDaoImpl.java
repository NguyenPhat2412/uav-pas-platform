package com.uav.platform.dao.impl;

import com.uav.platform.dao.IAssistantConversationDao;
import com.uav.platform.dao.base.HibernateGenericDao;
import com.uav.platform.entity.AssistantConversation;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Repository;

@Repository
public class AssistantConversationDaoImpl extends HibernateGenericDao<Long, AssistantConversation>
        implements IAssistantConversationDao {

    public AssistantConversationDaoImpl(final EntityManager entityManager) {
        super(AssistantConversation.class, entityManager);
    }
}
