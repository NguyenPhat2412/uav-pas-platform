package com.uav.platform.service.impl;

import com.uav.platform.common.constant.CoreConstants;
import com.uav.platform.dao.IAuthOtpTokenDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.record.IssuedChallenge;
import com.uav.platform.dto.record.PendingSignup;
import com.uav.platform.dto.response.AuthResponse;
import com.uav.platform.entity.AppUser;
import com.uav.platform.entity.AuthOtpToken;
import com.uav.platform.entity.RefreshToken;
import com.uav.platform.enums.AuthRateLimitAction;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.AuthMapper;
import com.uav.platform.mapper.UserMapper;
import com.uav.platform.security.ClientIpResolver;
import com.uav.platform.security.JwtTokenProvider;
import com.uav.platform.service.AuthMailService;
import com.uav.platform.service.AuthRateLimitService;
import com.uav.platform.service.AuthSessionLock;
import com.uav.platform.service.EmailDomainPolicyService;
import com.uav.platform.service.MailOtpSettingsService;
import com.uav.platform.service.RefreshTokenService;
import com.uav.platform.service.SessionTerminationService;
import com.uav.platform.service.TotpService;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.OptionalLong;
import java.util.UUID;

/**
 * Shared OTP token issuance, constant-time code verification, TOTP replay defense, rate-limiting,
 * cooldown and session helpers extracted from {@link AuthOtpServiceImpl}.
 */
final class AuthOtpTokenOperations {

    private static final int MAX_OTP_ATTEMPTS = 5;

    private final IUserDao userRepository;
    private final IAuthOtpTokenDao otpTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final RefreshTokenService refreshTokenService;
    private final AuthMailService authMailService;
    private final TotpService totpService;
    private final AuthMapper authMapper;
    private final UserMapper userMapper;
    private final int otpTtlMinutes;
    private final SecureRandom secureRandom;
    private final AuthRateLimitService rateLimiter;
    private final EmailDomainPolicyService emailDomainPolicy;
    private final SessionTerminationService sessionTermination;
    private final AuthSessionLock sessionLock;
    private final MailOtpSettingsService mailOtpSettings;

    AuthOtpTokenOperations(
            IUserDao userRepository,
            IAuthOtpTokenDao otpTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtTokenProvider jwtTokenProvider,
            RefreshTokenService refreshTokenService,
            AuthMailService authMailService,
            TotpService totpService,
            AuthMapper authMapper,
            UserMapper userMapper,
            int otpTtlMinutes,
            SecureRandom secureRandom,
            AuthRateLimitService rateLimiter,
            EmailDomainPolicyService emailDomainPolicy,
            SessionTerminationService sessionTermination,
            AuthSessionLock sessionLock,
            MailOtpSettingsService mailOtpSettings) {
        this.userRepository = userRepository;
        this.otpTokenRepository = otpTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
        this.refreshTokenService = refreshTokenService;
        this.authMailService = authMailService;
        this.totpService = totpService;
        this.authMapper = authMapper;
        this.userMapper = userMapper;
        this.otpTtlMinutes = otpTtlMinutes;
        this.secureRandom = secureRandom;
        this.rateLimiter = rateLimiter;
        this.emailDomainPolicy = emailDomainPolicy;
        this.sessionTermination = sessionTermination;
        this.sessionLock = sessionLock;
        this.mailOtpSettings = mailOtpSettings;
    }

    int effectiveOtpTtlMinutes() {
        return mailOtpSettings != null ? mailOtpSettings.effectiveOtpTtlMinutes() : otpTtlMinutes;
    }

    int effectiveMaxOtpAttempts() {
        return mailOtpSettings != null
                ? mailOtpSettings.effectiveMaxOtpAttempts()
                : MAX_OTP_ATTEMPTS;
    }

    AppUser requireUser(String username) {
        if (username == null || username.isBlank()) {
            throw SystemException.unauthorized("Authentication required");
        }
        return userRepository
                .findByUsername(username)
                .or(() -> userRepository.findByEmail(username))
                .orElseThrow(() -> SystemException.notFound(CoreConstants.USER_NOT_FOUND));
    }

    AppUser tokenUser(AuthOtpToken token) {
        AppUser user = token.getUser();
        if (user != null) return user;
        return userRepository
                .findByEmail(token.getEmail())
                .orElseThrow(() -> SystemException.notFound(CoreConstants.USER_NOT_FOUND));
    }

    AppUser lockUser(AppUser user) {
        if (sessionLock == null || user.getId() == null) return user;
        return sessionLock.lock(user);
    }

    boolean acceptTotp(AppUser user, String secret, String code) {
        OptionalLong step = totpService.matchStep(secret, code);
        if (step.isEmpty()) return false;
        Long last = user.getTotpLastStep();
        if (last != null && step.getAsLong() <= last) return false;
        user.setTotpLastStep(step.getAsLong());
        return true;
    }

    void terminateSessions(AppUser user, String reason) {
        if (sessionTermination != null) {
            sessionTermination.terminateAll(user, reason);
        } else if (refreshTokenService != null) {
            refreshTokenService.deleteByUser(user);
        }
    }

    void validateEmailDomain(String email) {
        if (emailDomainPolicy != null) {
            emailDomainPolicy.validateForAuth(email);
        }
    }

    void validateEmailForExistingAccount(String email) {
        if (emailDomainPolicy != null) {
            emailDomainPolicy.validateForExistingAccount(email);
        }
    }

    void limitClientEmailFromCurrentRequest() {
        if (rateLimiter == null) return;
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
            rateLimiter.checkClient(
                    AuthRateLimitAction.OTP_ISSUE, ClientIpResolver.resolve(attrs.getRequest()));
        }
    }

    void limitAccount(AuthRateLimitAction action, String key) {
        if (rateLimiter != null) rateLimiter.checkAccount(action, key);
    }

    void checkCooldown(String email, String purpose) {
        if (rateLimiter != null) {
            rateLimiter.checkResendCooldown(AuthOtpOperations.cooldownKey(email, purpose));
        }
    }

    AuthResponse issueFullSession(AppUser user) {
        String accessToken =
                jwtTokenProvider.generateToken(
                        user.getId(), user.getUsername(), user.getEmail(), user.getRole().name());
        String refreshTokenString = null;
        if (refreshTokenService != null) {
            RefreshToken refreshToken = refreshTokenService.createRefreshToken(user);
            refreshTokenString = refreshToken.getToken();
        }
        return authMapper.toResponse(accessToken, refreshTokenString, userMapper.toResponse(user));
    }

    AuthOtpToken createTotpChallengeToken(AppUser user) {
        invalidateExistingTokens(user.getEmail(), AuthOtpServiceImpl.PURPOSE_LOGIN_2FA);
        return otpTokenRepository.save(
                AuthOtpOperations.buildTotpChallengeToken(user, effectiveOtpTtlMinutes()));
    }

    IssuedChallenge issueOtpToken(
            AppUser user, String email, String purpose, String emailPurposeLabel) {
        return issueOtpToken(user, email, purpose, emailPurposeLabel, null, false);
    }

    IssuedChallenge issueOtpToken(
            AppUser user,
            String email,
            String purpose,
            String emailPurposeLabel,
            PendingSignup pending) {
        return issueOtpToken(user, email, purpose, emailPurposeLabel, pending, false);
    }

    IssuedChallenge issueOtpToken(
            AppUser user,
            String email,
            String purpose,
            String emailPurposeLabel,
            PendingSignup pending,
            boolean privilegedBudget) {
        if (rateLimiter != null) {
            rateLimiter.checkGlobalEmailBudget(
                    privilegedBudget
                            || AuthOtpServiceImpl.PURPOSE_LOGIN_2FA.equals(purpose)
                            || AuthOtpServiceImpl.PURPOSE_ENABLE_2FA_EMAIL.equals(purpose));
        }
        invalidateExistingTokens(email, purpose);
        String rawCode = String.format("%06d", secureRandom.nextInt(1_000_000));
        String challengeToken = UUID.randomUUID().toString();
        int ttlMinutes = effectiveOtpTtlMinutes();

        otpTokenRepository.save(
                AuthOtpOperations.buildOtpToken(
                        user,
                        email,
                        purpose,
                        passwordEncoder.encode(rawCode),
                        challengeToken,
                        ttlMinutes,
                        pending));

        authMailService.sendOtpEmail(email, emailPurposeLabel, rawCode, ttlMinutes);
        if (rateLimiter != null) {
            rateLimiter.startResendCooldown(AuthOtpOperations.cooldownKey(email, purpose));
        }
        String devPreview = authMailService.revealsOtp() ? rawCode : null;
        return new IssuedChallenge(challengeToken, devPreview);
    }

    IssuedChallenge issueDecoyResetToken(String email) {
        invalidateExistingTokens(email, AuthOtpServiceImpl.PURPOSE_PASSWORD_RESET);
        String challengeToken = UUID.randomUUID().toString();
        otpTokenRepository.save(
                AuthOtpOperations.buildDecoyResetToken(
                        email,
                        passwordEncoder.encode(AuthOtpOperations.decoyResetSecret()),
                        challengeToken,
                        effectiveOtpTtlMinutes()));
        if (rateLimiter != null) {
            rateLimiter.startResendCooldown(
                    AuthOtpOperations.cooldownKey(
                            email, AuthOtpServiceImpl.PURPOSE_PASSWORD_RESET));
        }
        String devPreview =
                authMailService.revealsOtp()
                        ? String.format("%06d", secureRandom.nextInt(1_000_000))
                        : null;
        return new IssuedChallenge(challengeToken, devPreview);
    }

    AuthOtpToken resolveActiveToken(String challengeToken, String email, String expectedPurpose) {
        Optional<AuthOtpToken> candidate = Optional.empty();
        if (challengeToken != null && !challengeToken.isBlank()) {
            candidate = otpTokenRepository.findByChallengeTokenForUpdate(challengeToken.trim());
        } else if (email != null && !email.isBlank()) {
            candidate =
                    otpTokenRepository
                            .findFirstByEmailIgnoreCaseAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(
                                    email.trim(), expectedPurpose)
                            .flatMap(
                                    t ->
                                            otpTokenRepository.findByChallengeTokenForUpdate(
                                                    t.getChallengeToken()));
        }
        AuthOtpToken token =
                candidate.orElseThrow(
                        () ->
                                SystemException.badRequest(
                                        "Phiên xác thực OTP không tồn tại hoặc đã hết hạn. Vui lòng yêu cầu gửi lại mã."));
        AuthOtpOperations.validateActiveToken(token, expectedPurpose, effectiveMaxOtpAttempts());
        return token;
    }

    void verifyTokenCode(AuthOtpToken token, String rawCode) {
        String normalized = rawCode != null ? rawCode.trim() : "";
        if (AuthOtpServiceImpl.TOTP_CHALLENGE.equals(token.getCodeHash())
                || !passwordEncoder.matches(normalized, token.getCodeHash())) {
            incrementChallengeAttempt(token);
            throw SystemException.unauthorized("Mã xác thực OTP không chính xác.");
        }
        consume(token);
    }

    void consume(AuthOtpToken token) {
        token.setConsumedAt(LocalDateTime.now());
        otpTokenRepository.save(token);
    }

    void incrementChallengeAttempt(AuthOtpToken token) {
        token.setAttempts(token.getAttempts() + 1);
        if (token.getAttempts() >= effectiveMaxOtpAttempts()) {
            token.setConsumedAt(LocalDateTime.now());
        }
        otpTokenRepository.save(token);
    }

    private void invalidateExistingTokens(String email, String purpose) {
        List<AuthOtpToken> active =
                otpTokenRepository.findByEmailIgnoreCaseAndPurposeAndConsumedAtIsNull(
                        email, purpose);
        LocalDateTime now = LocalDateTime.now();
        for (AuthOtpToken existing : active) {
            existing.setConsumedAt(now);
        }
        if (!active.isEmpty()) {
            otpTokenRepository.saveAll(active);
        }
    }
}
