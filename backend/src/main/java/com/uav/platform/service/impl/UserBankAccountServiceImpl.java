package com.uav.platform.service.impl;

import com.uav.platform.common.constant.CoreConstants;
import com.uav.platform.dao.IUserBankAccountDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.request.UserBankAccountRequest;
import com.uav.platform.dto.response.UserBankAccountResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.UserBankAccount;
import com.uav.platform.enums.NotificationType;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.UserBankAccountService;

import lombok.RequiredArgsConstructor;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class UserBankAccountServiceImpl implements UserBankAccountService {
    static final int MAX_ACCOUNTS = 5;

    private final IUserDao users;
    private final IUserBankAccountDao accounts;
    private final NotificationEventOperations notifications;

    @Override
    @Transactional(readOnly = true)
    public List<UserBankAccountResponse> list(String username) {
        return listFor(user(username).getId());
    }

    @Override
    @Transactional
    public UserBankAccountResponse add(String username, UserBankAccountRequest request) {
        AppUser user = lockedUser(username);
        String number = request.accountNumber().replaceAll("[ .-]", "");
        if (number.length() < 4 || number.length() > 19) {
            throw SystemException.badRequest(
                            "Số tài khoản gồm 4 đến 19 chữ hoặc số.", "VALIDATION_ERROR")
                    .at("accountNumber");
        }
        String bank = request.bankName().trim();
        List<UserBankAccount> saved = accounts.findByUserId(user.getId());
        if (saved.stream()
                .anyMatch(
                        a ->
                                a.getAccountNumber().equalsIgnoreCase(number)
                                        && a.getBankName().equalsIgnoreCase(bank))) {
            throw SystemException.conflict(
                            "Bạn đã lưu tài khoản này rồi.", "BANK_ACCOUNT_DUPLICATE")
                    .at("accountNumber");
        }
        if (saved.size() >= MAX_ACCOUNTS) {
            throw SystemException.conflict(
                    "Bạn lưu được tối đa "
                            + MAX_ACCOUNTS
                            + " tài khoản. Hãy xoá bớt một tài khoản trước.",
                    "BANK_ACCOUNT_LIMIT");
        }
        UserBankAccount account = new UserBankAccount();
        account.setUser(user);
        account.setBankName(bank);
        account.setAccountNumber(number);
        account.setAccountHolder(request.accountHolder().trim().toUpperCase(Locale.ROOT));
        account.setDefaultAccount(saved.isEmpty());
        UserBankAccount result = accounts.save(account);
        // Refunds go here, so the owner must hear about an account they did not add themselves.
        notifications.notifyUser(
                user.getId(),
                "Đã thêm tài khoản nhận hoàn tiền",
                bank
                        + " ••••"
                        + number.substring(number.length() - 4)
                        + ". Nếu không phải bạn thêm, hãy xoá tài khoản này và đổi mật khẩu ngay.",
                NotificationType.SYSTEM,
                "USER",
                user.getId());
        return toResponse(result);
    }

    @Override
    @Transactional
    public List<UserBankAccountResponse> makeDefault(String username, Long id) {
        Long userId = lockedUser(username).getId();
        UserBankAccount chosen = owned(userId, id);
        setOnlyDefault(userId, chosen);
        return listFor(userId);
    }

    @Override
    @Transactional
    public List<UserBankAccountResponse> remove(String username, Long id) {
        Long userId = lockedUser(username).getId();
        UserBankAccount account = owned(userId, id);
        accounts.delete(account);
        accounts.flush();
        if (account.isDefaultAccount()) {
            accounts.findByUserId(userId).stream()
                    .findFirst()
                    .ifPresent(next -> setOnlyDefault(userId, next));
        }
        return listFor(userId);
    }

    private void setOnlyDefault(Long userId, UserBankAccount chosen) {
        for (UserBankAccount account : accounts.findByUserId(userId)) {
            account.setDefaultAccount(false);
        }
        // One default per user is a unique index: clear the old one before setting the new one.
        accounts.flush();
        chosen.setDefaultAccount(true);
        accounts.saveAndFlush(chosen);
    }

    private UserBankAccount owned(Long userId, Long id) {
        return accounts.findById(id)
                .filter(a -> userId.equals(a.getUser().getId()))
                .orElseThrow(
                        () ->
                                SystemException.notFound(
                                        "Không tìm thấy tài khoản ngân hàng này.",
                                        "BANK_ACCOUNT_NOT_FOUND"));
    }

    private List<UserBankAccountResponse> listFor(Long userId) {
        return accounts.findByUserId(userId).stream()
                .map(UserBankAccountServiceImpl::toResponse)
                .toList();
    }

    private AppUser user(String username) {
        return users.findByUsername(username)
                .orElseThrow(() -> SystemException.notFound(CoreConstants.USER_NOT_FOUND));
    }

    /** Serialises changes per user, so two tabs cannot both add a "first" account. */
    private AppUser lockedUser(String username) {
        AppUser user = user(username);
        return users.findByIdForUpdate(user.getId()).orElse(user);
    }

    static UserBankAccountResponse toResponse(UserBankAccount account) {
        return new UserBankAccountResponse(
                account.getId(),
                account.getBankName(),
                account.getAccountNumber(),
                account.getAccountHolder(),
                account.isDefaultAccount());
    }
}
