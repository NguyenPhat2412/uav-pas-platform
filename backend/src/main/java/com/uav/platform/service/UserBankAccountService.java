package com.uav.platform.service;

import com.uav.platform.dto.request.UserBankAccountRequest;
import com.uav.platform.dto.response.UserBankAccountResponse;

import java.util.List;

/** Bank accounts a customer keeps in their profile to receive refunds. */
public interface UserBankAccountService {
    List<UserBankAccountResponse> list(String username);

    /** The first saved account becomes the default one. */
    UserBankAccountResponse add(String username, UserBankAccountRequest request);

    List<UserBankAccountResponse> makeDefault(String username, Long id);

    List<UserBankAccountResponse> remove(String username, Long id);
}
