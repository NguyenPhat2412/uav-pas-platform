package com.uav.platform.dao.impl;

import com.uav.platform.dao.IUserPermissionDao;
import com.uav.platform.dao.base.HibernateGenericDao;
import com.uav.platform.entity.UserPermission;

import jakarta.persistence.EntityManager;

import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class UserPermissionDaoImpl extends HibernateGenericDao<Long, UserPermission>
        implements IUserPermissionDao {

    public UserPermissionDaoImpl(final EntityManager entityManager) {
        super(UserPermission.class, entityManager);
    }

    @Override
    public Optional<UserPermission> findByUserIdAndPermissionCode(
            Long userId, com.uav.platform.enums.PermissionCode code) {
        return hql("select e from UserPermission e where e.user.id = :userId and e.permission.code = :code")
                .setParameter("userId", userId)
                .setParameter("code", code)
                .uniqueResultOptional();
    }

    @Override
    public List<UserPermission> findByUserId(Long userId) {
        return hql("select e from UserPermission e where e.user.id = :userId")
                .setParameter("userId", userId)
                .getResultList();
    }

    @Override
    public void deleteByUserIdAndPermissionCode(
            Long userId, com.uav.platform.enums.PermissionCode code) {
        hqlMutation(
                        "delete from UserPermission e where e.user.id = :userId and e.permission.code = :code")
                .setParameter("userId", userId)
                .setParameter("code", code)
                .executeUpdate();
    }

    @Override
    public void deleteByUserId(Long userId) {
        hqlMutation("delete from UserPermission e where e.user.id = :userId")
                .setParameter("userId", userId)
                .executeUpdate();
    }
}
