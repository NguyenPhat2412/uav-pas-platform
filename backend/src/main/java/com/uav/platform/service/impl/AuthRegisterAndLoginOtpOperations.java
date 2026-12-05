package com.uav.platform.service.impl;

import com.uav.platform.common.constant.CoreConstants;
import com.uav.platform.dao.IAuthOtpTokenDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.record.IssuedChallenge;
import com.uav.platform.dto.record.PendingSignup;
import com.uav.platform.dto.record.RegistrationInput;
import com.uav.platform.dto.request.RegisterRequest;
import com.uav.platform.dto.request.ResendOtpRequest;
import com.uav.platform.dto.request.VerifyOtpRequest;
import com.uav.platform.dto.response.AuthResponse;
import com.uav.platform.dto.response.OtpChallengeResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.AuthOtpToken;
import com.uav.platform.enums.AuthRateLimitAction;
import com.uav.platform.enums.UserStatus;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.UserMapper;
import com.uav.platform.service.AuthMailService;

import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.function.Function;

/**
 * Registration OTP verification, login 2FA challenges and OTP resend use-cases extracted from
 * {@link AuthOtpServiceImpl}.
 */
final class AuthRegisterAndLoginOtpOperations {

    private final IUserDao userRepository;
    private final IAuthOtpTokenDao otpTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final UserMapper userMapper;
    private final AuthOtpTokenOperations tokens;

    AuthRegisterAndLoginOtpOperations(
            IUserDao userRepository,
            IAuthOtpTokenDao otpTokenRepository,
            PasswordEncoder passwordEncoder,
            UserMapper userMapper,
            AuthOtpTokenOperations tokens) {
        this.userRepository = userRepository;
        this.otpTokenRepository = otpTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.userMapper = userMapper;
        this.tokens = tokens;
    }

    OtpChallengeResponse requestRegisterOtp(RegisterRequest request) {
        RegistrationInput in = RegistrationOperations.normalize(request);
        tokens.validateEmailDomain(in.email());
        tokens.checkCooldown(in.email(), AuthOtpServiceImpl.PURPOSE_REGISTER_VERIFY);
        tokens.limitAccount(AuthRateLimitAction.OTP_ISSUE, in.email());
        Optional<AppUser> existingByEmail =
                userRepository.findFirstByEmailIgnoreCaseOrderByIdAsc(in.email());
        IssuedChallenge issued;
        AppUser targetUser;

        if (existingByEmail.isPresent()) {
            AppUser existing = existingByEmail.get();
            if (existing.isEmailVerified()) {
                throw SystemException.conflict(
                                RegistrationOperations.TAKEN_EMAIL, "REGISTER_EMAIL_TAKEN")
                        .at("email");
            }
            if (!existing.getUsername().equalsIgnoreCase(in.username())
                    && userRepository.existsByUsernameIgnoreCase(in.username())) {
                throw SystemException.conflict(
                                RegistrationOperations.TAKEN_USERNAME, "REGISTER_USERNAME_TAKEN")
                        .at("username");
            }
            if (!in.phoneNumber().equals(existing.getPhoneNumber())
                    && userRepository.existsByPhoneNumber(in.phoneNumber())) {
                throw SystemException.conflict(
                                RegistrationOperations.TAKEN_PHONE, "REGISTER_PHONE_TAKEN")
                        .at("phoneNumber");
            }
            targetUser = existing;
            issued =
                    tokens.issueOtpToken(
                            existing,
                            existing.getEmail(),
                            AuthOtpServiceImpl.PURPOSE_REGISTER_VERIFY,
                            "Xác thực email đăng ký tài khoản",
                            new PendingSignup(
                                    in.username(),
                                    in.phoneNumber(),
                                    passwordEncoder.encode(request.password())));
        } else {
            if (userRepository.existsByUsernameIgnoreCase(in.username())) {
                throw SystemException.conflict(
                                RegistrationOperations.TAKEN_USERNAME, "REGISTER_USERNAME_TAKEN")
                        .at("username");
            }
            if (userRepository.existsByPhoneNumber(in.phoneNumber())) {
                throw SystemException.conflict(
                                RegistrationOperations.TAKEN_PHONE, "REGISTER_PHONE_TAKEN")
                        .at("phoneNumber");
            }
            AppUser newUser =
                    UserAccountServiceImpl.createUser(
                            in.username(),
                            in.email(),
                            passwordEncoder.encode(request.password()),
                            in.phoneNumber(),
                            null,
                            null,
                            in.role(),
                            in.status());
            newUser.setEmailVerified(false);
            newUser.setTwoFactorEnabled(false);
            newUser.setTwoFactorMethod(AuthOtpServiceImpl.METHOD_EMAIL);
            targetUser = userRepository.save(newUser);
            issued =
                    tokens.issueOtpToken(
                            targetUser,
                            targetUser.getEmail(),
                            AuthOtpServiceImpl.PURPOSE_REGISTER_VERIFY,
                            "Xác thực email đăng ký tài khoản");
        }

        return new OtpChallengeResponse(
                issued.challengeToken(),
                targetUser.getEmail(),
                AuthMailService.maskEmail(targetUser.getEmail()),
                AuthOtpServiceImpl.PURPOSE_REGISTER_VERIFY,
                AuthOtpServiceImpl.METHOD_EMAIL,
                tokens.effectiveOtpTtlMinutes() * 60,
                "Mã xác thực OTP gồm 6 chữ số đã được gửi tới email của bạn.",
                issued.devOtpPreview());
    }

    AuthResponse verifyEmailOtp(VerifyOtpRequest request) {
        if (request == null || request.code() == null || request.code().isBlank()) {
            throw SystemException.badRequest("Mã OTP là bắt buộc");
        }
        if (request.challengeToken() == null || request.challengeToken().isBlank()) {
            throw SystemException.badRequest(
                    "Phiên đăng ký không hợp lệ. Vui lòng đăng ký lại.",
                    "REGISTER_CHALLENGE_REQUIRED");
        }
        AuthOtpToken token =
                tokens.resolveActiveToken(
                        request.challengeToken(), null, AuthOtpServiceImpl.PURPOSE_REGISTER_VERIFY);
        tokens.limitAccount(AuthRateLimitAction.OTP_VERIFY, token.getEmail());
        tokens.verifyTokenCode(token, request.code());

        AppUser user = tokens.tokenUser(token);
        AuthOtpOperations.applyPendingSignup(user, token, userRepository);
        user.setEmailVerified(true);
        UserAccountServiceImpl.resetFailedAttempts(user);
        if (RegistrationOperations.awaitsApproval(user)) {
            userRepository.save(user);
            return AuthOtpOperations.pendingApprovalResponse(userMapper.toResponse(user));
        }
        userRepository.save(user);
        if (user.getStatus() != UserStatus.ACTIVE || user.isManualLocked()) {
            throw SystemException.badRequest(CoreConstants.ACCOUNT_INACTIVE);
        }
        return tokens.issueFullSession(user);
    }

    AuthResponse createLoginChallenge(AppUser user) {
        if (!user.isEmailVerified()) {
            tokens.checkCooldown(user.getEmail(), AuthOtpServiceImpl.PURPOSE_REGISTER_VERIFY);
            tokens.limitClientEmailFromCurrentRequest();
            tokens.limitAccount(AuthRateLimitAction.OTP_ISSUE, user.getEmail());
            IssuedChallenge issued =
                    tokens.issueOtpToken(
                            user,
                            user.getEmail(),
                            AuthOtpServiceImpl.PURPOSE_REGISTER_VERIFY,
                            "Xác thực địa chỉ Email tài khoản");
            return AuthResponse.challenge(
                    AuthOtpServiceImpl.METHOD_EMAIL_VERIFY,
                    issued.challengeToken(),
                    AuthMailService.maskEmail(user.getEmail()),
                    issued.devOtpPreview(),
                    userMapper.toResponse(user));
        }

        if (AuthOtpOperations.usesTotp(user)) {
            AuthOtpToken challenge = tokens.createTotpChallengeToken(user);
            return AuthResponse.challenge(
                    AuthOtpServiceImpl.METHOD_TOTP,
                    challenge.getChallengeToken(),
                    AuthMailService.maskEmail(user.getEmail()),
                    null,
                    userMapper.toResponse(user));
        }

        tokens.checkCooldown(user.getEmail(), AuthOtpServiceImpl.PURPOSE_LOGIN_2FA);
        tokens.limitClientEmailFromCurrentRequest();
        tokens.limitAccount(AuthRateLimitAction.OTP_ISSUE, user.getEmail());
        IssuedChallenge issued =
                tokens.issueOtpToken(
                        user,
                        user.getEmail(),
                        AuthOtpServiceImpl.PURPOSE_LOGIN_2FA,
                        "Xác thực đăng nhập 2 lớp (2FA Email OTP)");
        return AuthResponse.challenge(
                AuthOtpServiceImpl.METHOD_EMAIL,
                issued.challengeToken(),
                AuthMailService.maskEmail(user.getEmail()),
                issued.devOtpPreview(),
                userMapper.toResponse(user));
    }

    AuthResponse verifyLogin2fa(VerifyOtpRequest request) {
        if (request == null || request.code() == null || request.code().isBlank()) {
            throw SystemException.badRequest("Mã xác thực 2FA là bắt buộc");
        }
        if (request.challengeToken() == null || request.challengeToken().isBlank()) {
            throw SystemException.badRequest(
                    "Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.",
                    "AUTH_CHALLENGE_REQUIRED");
        }
        AuthOtpToken token =
                tokens.resolveActiveToken(
                        request.challengeToken(), null, AuthOtpServiceImpl.PURPOSE_LOGIN_2FA);
        tokens.limitAccount(AuthRateLimitAction.OTP_VERIFY, token.getEmail());
        AppUser user = tokens.lockUser(tokens.tokenUser(token));

        if (AuthOtpServiceImpl.TOTP_CHALLENGE.equals(token.getCodeHash())
                || AuthOtpOperations.usesTotp(user)) {
            if (!AuthOtpOperations.usesTotp(user)) {
                tokens.consume(token);
                throw SystemException.badRequest(
                        "Phiên đăng nhập đã thay đổi. Vui lòng đăng nhập lại.",
                        "AUTH_CHALLENGE_STALE");
            }
            if (!tokens.acceptTotp(user, user.getTotpSecret(), request.code())) {
                tokens.incrementChallengeAttempt(token);
                throw SystemException.unauthorized(
                        "Mã Google Authenticator (TOTP) không chính xác hoặc đã hết hạn.");
            }
            tokens.consume(token);
        } else {
            tokens.verifyTokenCode(token, request.code());
        }

        if (user.isManualLocked() || user.getStatus() != UserStatus.ACTIVE) {
            throw SystemException.badRequest(CoreConstants.ACCOUNT_INACTIVE);
        }
        UserAccountServiceImpl.resetFailedAttempts(user);
        userRepository.save(user);
        return tokens.issueFullSession(user);
    }

    OtpChallengeResponse resendOtp(
            ResendOtpRequest request, Function<String, OtpChallengeResponse> passwordResetFn) {
        if (request == null) {
            throw SystemException.badRequest("Thông tin yêu cầu gửi lại OTP không hợp lệ");
        }
        String requestedPurpose =
                request.purpose() != null && !request.purpose().isBlank()
                        ? request.purpose().trim().toUpperCase()
                        : null;
        String requestedEmail = request.email() != null ? request.email().trim() : null;

        if (request.challengeToken() == null || request.challengeToken().isBlank()) {
            if (AuthOtpServiceImpl.PURPOSE_REGISTER_VERIFY.equals(requestedPurpose)) {
                throw SystemException.badRequest(
                        "Phiên đăng ký không hợp lệ. Vui lòng đăng ký lại.",
                        "REGISTER_CHALLENGE_REQUIRED");
            }
            if (AuthOtpServiceImpl.PURPOSE_PASSWORD_RESET.equals(requestedPurpose)
                    && requestedEmail != null
                    && !requestedEmail.isBlank()) {
                return passwordResetFn.apply(requestedEmail);
            }
            throw SystemException.badRequest(
                    "Phiên xác thực không hợp lệ. Vui lòng bắt đầu lại.",
                    "AUTH_CHALLENGE_REQUIRED");
        }

        Optional<AuthOtpToken> found =
                otpTokenRepository.findByChallengeToken(request.challengeToken().trim());
        if (found.isEmpty()) {
            if (AuthOtpServiceImpl.PURPOSE_PASSWORD_RESET.equals(requestedPurpose)
                    && requestedEmail != null
                    && !requestedEmail.isBlank()) {
                return passwordResetFn.apply(requestedEmail);
            }
            throw SystemException.badRequest(
                    "Phiên xác thực không tồn tại. Vui lòng bắt đầu lại.", "OTP_CHALLENGE_UNKNOWN");
        }
        AuthOtpToken prev = found.get();
        if (AuthOtpOperations.consumed(prev)) {
            throw SystemException.badRequest(
                    "Phiên xác thực này đã được dùng hoặc đã được thay bằng phiên mới. Vui lòng bắt đầu lại.",
                    "OTP_CHALLENGE_SUPERSEDED");
        }
        String purpose = prev.getPurpose();
        if (AuthOtpServiceImpl.PURPOSE_PASSWORD_RESET.equals(purpose)) {
            return passwordResetFn.apply(prev.getEmail());
        }

        AppUser user = prev.getUser();
        String email = prev.getEmail();
        if (user == null && email != null && !email.isBlank()) {
            user = userRepository.findByEmail(email).orElse(null);
        }
        if (user == null || email == null || email.isBlank()) {
            throw SystemException.notFound("Không tìm thấy phiên xác thực hoặc tài khoản email");
        }
        if (AuthOtpServiceImpl.PURPOSE_LOGIN_2FA.equals(purpose)) {
            if (AuthOtpServiceImpl.TOTP_CHALLENGE.equals(prev.getCodeHash())
                    || AuthOtpOperations.usesTotp(user)) {
                throw SystemException.badRequest(
                        "Tài khoản này xác thực bằng Google Authenticator. Vui lòng nhập mã 6 số từ ứng dụng.",
                        "AUTH_2FA_TOTP_REQUIRED");
            }
            if (AuthOtpOperations.expired(prev)) {
                throw SystemException.badRequest(
                        "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
                        "OTP_CHALLENGE_EXPIRED");
            }
        }
        tokens.checkCooldown(email, purpose);
        tokens.limitAccount(AuthRateLimitAction.OTP_ISSUE, email);

        String label =
                switch (purpose) {
                    case AuthOtpServiceImpl.PURPOSE_REGISTER_VERIFY ->
                            "Xác thực email đăng ký tài khoản";
                    case AuthOtpServiceImpl.PURPOSE_ENABLE_2FA_EMAIL ->
                            "Kích hoạt bảo mật 2 lớp (Email OTP)";
                    default -> "Xác thực đăng nhập 2 lớp (2FA Email OTP)";
                };

        PendingSignup pending =
                AuthOtpServiceImpl.PURPOSE_REGISTER_VERIFY.equals(purpose)
                                && (prev.getPendingUsername() != null
                                        || prev.getPendingPhoneNumber() != null
                                        || prev.getPendingPasswordHash() != null)
                        ? new PendingSignup(
                                prev.getPendingUsername(),
                                prev.getPendingPhoneNumber(),
                                prev.getPendingPasswordHash())
                        : null;
        IssuedChallenge issued =
                tokens.issueOtpToken(user, user.getEmail(), purpose, label, pending);
        return new OtpChallengeResponse(
                issued.challengeToken(),
                user.getEmail(),
                AuthMailService.maskEmail(user.getEmail()),
                purpose,
                AuthOtpServiceImpl.METHOD_EMAIL,
                tokens.effectiveOtpTtlMinutes() * 60,
                "Đã gửi mã OTP mới tới email của bạn.",
                issued.devOtpPreview());
    }
}
