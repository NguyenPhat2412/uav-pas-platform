package com.uav.platform.dto.response;

public record UserBankAccountResponse(
        Long id,
        String bankName,
        String accountNumber,
        String accountHolder,
        boolean defaultAccount) {}
