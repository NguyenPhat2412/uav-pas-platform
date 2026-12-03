package com.uav.platform.service.impl;

import com.uav.platform.common.dto.response.MessageResponse;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.record.IssuedChallenge;
import com.uav.platform.dto.request.ForgotPasswordRequest;
import com.uav.platform.dto.request.ResetPasswordRequest;
import com.uav.platform.dto.request.TwoFactorDisableRequest;
import com.uav.platform.dto.request.TwoFactorSetupRequest;
import com.uav.platform.dto.request.TwoFactorVerifyRequest;
import com.uav.platform.dto.response.OtpChallengeResponse;
import com.uav.platform.dto.response.TwoFactorSetupResponse;
import com.uav.platform.dto.response.TwoFactorStatusResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.AuthOtpToken;
import com.uav.platform.enums.AuthRateLimitAction;
import com.uav.platform.error.SystemException;
import com.uav.platform.service.AuthMailService;
import com.uav.platform.service.EmailDomainPolicyService;
import com.uav.platform.service.TotpService;

import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.OptionalLong;

/**
 * Password recovery (forgot/reset with decoy anti-enumeration) and 2FA lifecycle
 * (status/setup/enable/disable) use-cases extracted from {@link AuthOtpServiceImpl}.
 */
final class AuthRecoveryAndTwoFactorOperations {

    private final IUserDao userRepository;
    private final PasswordEncoder passwordEncoder;
    private final TotpService totpService;
    private final AuthOtpTokenOperations tokens;

    AuthRecoveryAndTwoFactorOperations(
            IUserDao userRepository,
            PasswordEncoder passwordEncoder,
            TotpService totpService,
            AuthOtpTokenOperations tokens) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.totpService = totpService;
        this.tokens = tokens;
    }

    OtpChallengeResponse forgotPassword(ForgotPasswordRequest request, String source) {
        if (request == null || request.email() == null || request.email().isBlank()) {
            throw SystemException.badRequest("Vui lòng nhập địa chỉ email");
        }
        return passwordResetChallenge(request.email().trim(), "admin-support".equals(source));
    }

    OtpChallengeResponse passwordResetChallenge(String rawEmail) {
        return passwordResetChallenge(rawEmail, false);
    }

    OtpChallengeResponse passwordResetChallenge(String rawEmail, boolean adminSupport) {
        String email = EmailDomainPolicyService.validateSyntaxAndReserved(rawEmail);
        tokens.validateEmailForExistingAccount(email);
        tokens.checkCooldown(email, AuthOtpServiceImpl.PURPOSE_PASSWORD_RESET);
        tokens.limitAccount(AuthRateLimitAction.OTP_ISSUE, email);
        AppUser user =
                userRepository
                        .findByEmail(email)
                        .or(() -> userRepository.findFirstByEmailIgnoreCaseOrderByIdAsc(email))
                        .orElse(null);
        IssuedChallenge issued =
                user != null
                        ? tokens.issueOtpToken(
                                user,
                                user.getEmail(),
                                AuthOtpServiceImpl.PURPOSE_PASSWORD_RESET,
                                "Khôi phục mật khẩu tài khoản",
                                null,
                                adminSupport)
                        : tokens.issueDecoyResetToken(email);
        return new OtpChallengeResponse(
                issued.challengeToken(),
                email,
                AuthMailService.maskEmail(email),
                AuthOtpServiceImpl.PURPOSE_PASSWORD_RESET,
                AuthOtpServiceImpl.METHOD_EMAIL,
                tokens.effectiveOtpTtlMinutes() * 60,
                AuthOtpServiceImpl.RESET_SENT_MESSAGE,
                issued.devOtpPreview());
    }

    MessageResponse resetPassword(ResetPasswordRequest request) {
        if (request == null || request.code() == null) {
            throw SystemException.badRequest("Thông tin đặt lại mật khẩu không hợp lệ");
        }
        RegistrationOperations.checkPassword(
                request.newPassword(), request.confirmPassword(), "newPassword", "confirmPassword");
        AuthOtpToken token =
                tokens.resolveActiveToken(
                        request.challengeToken(),
                        request.email(),
                        AuthOtpServiceImpl.PURPOSE_PASSWORD_RESET);
        tokens.limitAccount(AuthRateLimitAction.OTP_VERIFY, token.getEmail());
        tokens.verifyTokenCode(token, request.code());

        AppUser user = tokens.tokenUser(token);
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        user.setEmailVerified(true);
        UserAccountServiceImpl.resetFailedAttempts(user);
        userRepository.save(user);
        tokens.terminateSessions(user, "PASSWORD_RESET");

        return new MessageResponse("Đặt lại mật khẩu thành công. Bạn có thể đăng nhập ngay.");
    }

    TwoFactorStatusResponse get2faStatus(String username) {
        return AuthOtpOperations.to2faStatus(tokens.requireUser(username));
    }

    TwoFactorSetupResponse setup2fa(String username, TwoFactorSetupRequest request) {
        AppUser user = tokens.requireUser(username);
        String method =
                request != null && request.method() != null && !request.method().isBlank()
                        ? request.method().trim().toUpperCase()
                        : AuthOtpServiceImpl.METHOD_EMAIL;

        if (AuthOtpServiceImpl.METHOD_TOTP.equals(method)) {
            String secret = totpService.generateSecret();
            user.setPendingTotpSecret(secret);
            userRepository.save(user);
            String otpauthUri = totpService.buildOtpAuthUri(user.getEmail(), secret);
            return new TwoFactorSetupResponse(
                    AuthOtpServiceImpl.METHOD_TOTP,
                    secret,
                    otpauthUri,
                    totpService.getIssuer(),
                    user.getEmail(),
                    null,
                    AuthMailService.maskEmail(user.getEmail()),
                    null,
                    "Quét mã QR bằng Google Authenticator hoặc nhập khóa bí mật, sau đó nhập mã 6 số để kích hoạt.");
        }

        tokens.checkCooldown(user.getEmail(), AuthOtpServiceImpl.PURPOSE_ENABLE_2FA_EMAIL);
        tokens.limitClientEmailFromCurrentRequest();
        tokens.limitAccount(AuthRateLimitAction.OTP_ISSUE, user.getEmail());
        IssuedChallenge issued =
                tokens.issueOtpToken(
                        user,
                        user.getEmail(),
                        AuthOtpServiceImpl.PURPOSE_ENABLE_2FA_EMAIL,
                        "Kích hoạt bảo mật 2 lớp (Email OTP)");

        return new TwoFactorSetupResponse(
                AuthOtpServiceImpl.METHOD_EMAIL,
                null,
                null,
                totpService.getIssuer(),
                user.getEmail(),
                issued.challengeToken(),
                AuthMailService.maskEmail(user.getEmail()),
                issued.devOtpPreview(),
                "Mã OTP xác nhận bật 2FA qua Email đã được gửi tới hộp thư của bạn.");
    }

    TwoFactorStatusResponse enable2fa(String username, TwoFactorVerifyRequest request) {
        AppUser user = tokens.requireUser(username);
        if (request == null || request.code() == null || request.code().isBlank()) {
            throw SystemException.badRequest("Vui lòng nhập mã xác thực 6 chữ số");
        }
        String method =
                request.method() != null && !request.method().isBlank()
                        ? request.method().trim().toUpperCase()
                        : AuthOtpServiceImpl.METHOD_EMAIL;

        if (AuthOtpServiceImpl.METHOD_TOTP.equals(method)) {
            String pending = user.getPendingTotpSecret();
            if (pending == null || pending.isBlank()) {
                throw SystemException.badRequest(
                        "Chưa khởi tạo khóa TOTP. Vui lòng bấm Thiết lập 2FA trước.");
            }
            OptionalLong step = totpService.matchStep(pending, request.code());
            if (step.isEmpty()) {
                throw SystemException.badRequest(
                        "Mã xác thực từ ứng dụng Authenticator không chính xác.");
            }
            user.setTotpSecret(pending);
            user.setPendingTotpSecret(null);
            user.setTotpLastStep(step.getAsLong());
            user.setTwoFactorEnabled(true);
            user.setTwoFactorMethod(AuthOtpServiceImpl.METHOD_TOTP);
            user.setEmailVerified(true);
            userRepository.save(user);
            return AuthOtpOperations.to2faStatus(user);
        }

        AuthOtpToken token =
                tokens.resolveActiveToken(
                        request.challengeToken(),
                        user.getEmail(),
                        AuthOtpServiceImpl.PURPOSE_ENABLE_2FA_EMAIL);
        if (token.getEmail() == null || !token.getEmail().equalsIgnoreCase(user.getEmail())) {
            throw SystemException.badRequest(
                    "Phiên xác thực không hợp lệ cho thao tác này. Vui lòng bắt đầu lại.",
                    "OTP_CHALLENGE_PURPOSE_MISMATCH");
        }
        tokens.verifyTokenCode(token, request.code());
        user.setTwoFactorEnabled(true);
        user.setTwoFactorMethod(AuthOtpServiceImpl.METHOD_EMAIL);
        user.setEmailVerified(true);
        userRepository.save(user);
        return AuthOtpOperations.to2faStatus(user);
    }

    TwoFactorStatusResponse disable2fa(String username, TwoFactorDisableRequest request) {
        AppUser user = tokens.lockUser(tokens.requireUser(username));
        tokens.limitAccount(AuthRateLimitAction.OTP_VERIFY, "2fa-disable:" + user.getUsername());
        String password = request != null ? request.password() : null;
        String code = request != null ? request.code() : null;
        if (password != null && !password.isBlank()) {
            if (user.getPasswordHash() == null
                    || !passwordEncoder.matches(password, user.getPasswordHash())) {
                throw SystemException.badRequest(
                        "Mật khẩu xác nhận không chính xác", "AUTH_2FA_DISABLE_PASSWORD_INVALID");
            }
        } else if (code != null && !code.isBlank()) {
            if (!AuthOtpOperations.usesTotp(user)
                    || !tokens.acceptTotp(user, user.getTotpSecret(), code)) {
                throw SystemException.badRequest(
                        "Mã xác thực 2FA không chính xác hoặc đã hết hạn.",
                        "AUTH_2FA_DISABLE_CODE_INVALID");
            }
        } else {
            throw SystemException.badRequest(
                    "Vui lòng nhập mật khẩu hiện tại để tắt xác thực 2 lớp.",
                    "AUTH_2FA_DISABLE_CONFIRM_REQUIRED");
        }
        user.setTwoFactorEnabled(false);
        user.setTwoFactorMethod(AuthOtpServiceImpl.METHOD_EMAIL);
        user.setPendingTotpSecret(null);
        userRepository.save(user);
        return AuthOtpOperations.to2faStatus(user);
    }
}
