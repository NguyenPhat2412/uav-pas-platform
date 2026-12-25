package com.uav.platform.dao.impl;

import com.uav.platform.dao.IUserBankAccountDao;
import com.uav.platform.dao.base.HibernateGenericDao;
import com.uav.platform.entity.UserBankAccount;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class UserBankAccountDaoImpl extends HibernateGenericDao<Long, UserBankAccount>
        implements IUserBankAccountDao {

    public UserBankAccountDaoImpl(final EntityManager entityManager) {
        super(UserBankAccount.class, entityManager);
    }

    @Override
    public List<UserBankAccount> findByUserId(Long userId) {
        return hql(
                        "select b from UserBankAccount b where b.user.id = :userId"
                                + " order by b.defaultAccount desc, b.id desc",
                        UserBankAccount.class)
                .setParameter("userId", userId)
                .getResultList();
    }

    @Override
    public void deleteByUserId(Long userId) {
        hqlMutation("delete from UserBankAccount b where b.user.id = :userId")
                .setParameter("userId", userId)
                .executeUpdate();
    }
}
