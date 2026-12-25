package com.uav.platform.dao;

import com.uav.platform.dao.base.IGenericDao;
import com.uav.platform.entity.UserBankAccount;

import java.util.List;

public interface IUserBankAccountDao extends IGenericDao<Long, UserBankAccount> {
    /** Default account first, then newest. */
    List<UserBankAccount> findByUserId(Long userId);

    void deleteByUserId(Long userId);
}
