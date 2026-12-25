package com.uav.platform.rest;

import com.uav.platform.config.ApiRoutes;
import com.uav.platform.dto.request.UserBankAccountRequest;
import com.uav.platform.dto.response.UserBankAccountResponse;
import com.uav.platform.service.UserBankAccountService;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Bank accounts the signed-in user saved to receive refunds. */
@RestController
@RequestMapping(ApiRoutes.Users.FULL_PROFILE_BANK_ACCOUNTS)
@PreAuthorize("isAuthenticated()")
@RequiredArgsConstructor
public class UserBankAccountController {
    private final UserBankAccountService accounts;

    @GetMapping
    public ResponseEntity<List<UserBankAccountResponse>> list(Authentication auth) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(accounts.list(auth.getName()));
    }

    @PostMapping
    public ResponseEntity<UserBankAccountResponse> add(
            @Valid @RequestBody UserBankAccountRequest request, Authentication auth) {
        return ResponseEntity.status(201).body(accounts.add(auth.getName(), request));
    }

    @PutMapping(ApiRoutes.Users.BANK_ACCOUNT_DEFAULT)
    public ResponseEntity<List<UserBankAccountResponse>> makeDefault(
            @PathVariable Long id, Authentication auth) {
        return ResponseEntity.ok(accounts.makeDefault(auth.getName(), id));
    }

    @DeleteMapping(ApiRoutes.Users.BANK_ACCOUNT_BY_ID)
    public ResponseEntity<List<UserBankAccountResponse>> remove(
            @PathVariable Long id, Authentication auth) {
        return ResponseEntity.ok(accounts.remove(auth.getName(), id));
    }
}
