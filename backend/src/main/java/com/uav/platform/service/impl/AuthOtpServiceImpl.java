package com.uav.platform.service.impl;

import com.uav.platform.common.dto.response.MessageResponse;
import com.uav.platform.dao.IAuthOtpTokenDao;
import com.uav.platform.dao.IUserDao;
import com.uav.platform.dto.request.*;
import com.uav.platform.dto.response.*;
import com.uav.platform.entity.AppUser;
import com.uav.platform.error.SystemException;
import com.uav.platform.mapper.AuthMapper;
import com.uav.platform.mapper.UserMapper;
import com.uav.platform.security.JwtTokenProvider;
import com.uav.platform.service.AuthMailService;
import com.uav.platform.service.AuthOtpService;
import com.uav.platform.service.AuthRateLimitService;
import com.uav.platform.service.AuthSessionLock;
import com.uav.platform.service.EmailDomainPolicyService;
import com.uav.platform.service.MailOtpSettingsService;
import com.uav.platform.service.RefreshTokenService;
import com.uav.platform.service.SessionTerminationService;
import com.uav.platform.service.TotpService;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;

@Service
@Transactional
public class AuthOtpServiceImpl implements AuthOtpService {

    public static final String PURPOSE_REGISTER_VERIFY = "REGISTER_VERIFY";
    public static final String PURPOSE_LOGIN_2FA = "LOGIN_2FA";
    public static final String PURPOSE_PASSWORD_RESET = "PASSWORD_RESET";
    public static final String PURPOSE_ENABLE_2FA_EMAIL = "ENABLE_2FA_EMAIL";

    public static final String METHOD_EMAIL = "EMAIL";
    public static final String METHOD_TOTP = "TOTP";
    public static final String METHOD_EMAIL_VERIFY = "EMAIL_VERIFY";

    /** Code hash of a login challenge that is answered with an authenticator code. */
    public static final String TOTP_CHALLENGE = "TOTP_CHALLENGE";

    private static final int MAX_OTP_ATTEMPTS = 5;

    public static final String RESET_SENT_MESSAGE =
            "Nếu email đã được đăng ký, mã OTP đặt lại mật khẩu đã được gửi tới hộp thư của bạn.";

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
    private final SecureRandom secureRandom = new SecureRandom();
    private AuthRateLimitService rateLimiter;
    private EmailDomainPolicyService emailDomainPolicy;
    private SessionTerminationService sessionTermination;
    private AuthSessionLock sessionLock;
    private MailOtpSettingsService mailOtpSettings;

    @Autowired
    public AuthOtpServiceImpl(
            IUserDao userRepository,
            IAuthOtpTokenDao otpTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtTokenProvider jwtTokenProvider,
            @Autowired(required = false) RefreshTokenService refreshTokenService,
            AuthMailService authMailService,
            TotpService totpService,
            AuthMapper authMapper,
            UserMapper userMapper,
            @Value("${app.auth.otp-ttl-minutes:10}") int otpTtlMinutes) {
        this.userRepository = userRepository;
        this.otpTokenRepository = otpTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
        this.refreshTokenService = refreshTokenService;
        this.authMailService = authMailService;
        this.totpService = totpService;
        this.authMapper = authMapper;
        this.userMapper = userMapper;
        this.otpTtlMinutes = otpTtlMinutes > 0 ? otpTtlMinutes : 10;
    }

    @Autowired(required = false)
    public void setRateLimiter(AuthRateLimitService rateLimiter) {
        this.rateLimiter = rateLimiter;
    }

    @Autowired(required = false)
    public void setSessionTermination(SessionTerminationService sessionTermination) {
        this.sessionTermination = sessionTermination;
    }

    @Autowired(required = false)
    public void setSessionLock(AuthSessionLock sessionLock) {
        this.sessionLock = sessionLock;
    }

    @Autowired(required = false)
    public void setEmailDomainPolicy(EmailDomainPolicyService emailDomainPolicy) {
        this.emailDomainPolicy = emailDomainPolicy;
    }

    @Autowired(required = false)
    public void setMailOtpSettings(MailOtpSettingsService mailOtpSettings) {
        this.mailOtpSettings = mailOtpSettings;
    }

    private AuthOtpTokenOperations tokenOperations() {
        return new AuthOtpTokenOperations(
                userRepository,
                otpTokenRepository,
                passwordEncoder,
                jwtTokenProvider,
                refreshTokenService,
                authMailService,
                totpService,
                authMapper,
                userMapper,
                otpTtlMinutes,
                secureRandom,
                rateLimiter,
                emailDomainPolicy,
                sessionTermination,
                sessionLock,
                mailOtpSettings);
    }

    private AuthRegisterAndLoginOtpOperations registerAndLoginOperations() {
        return new AuthRegisterAndLoginOtpOperations(
                userRepository, otpTokenRepository, passwordEncoder, userMapper, tokenOperations());
    }

    private AuthRecoveryAndTwoFactorOperations recoveryAndTwoFactorOperations() {
        return new AuthRecoveryAndTwoFactorOperations(
                userRepository, passwordEncoder, totpService, tokenOperations());
    }

    @Override
    public OtpChallengeResponse requestRegisterOtp(RegisterRequest request) {
        return registerAndLoginOperations().requestRegisterOtp(request);
    }

    @Override
    @Transactional(noRollbackFor = SystemException.class)
    public AuthResponse verifyEmailOtp(VerifyOtpRequest request) {
        return registerAndLoginOperations().verifyEmailOtp(request);
    }

    @Override
    public AuthResponse createLoginChallenge(AppUser user, String methodOverride) {
        return registerAndLoginOperations().createLoginChallenge(user);
    }

    @Override
    @Transactional(noRollbackFor = SystemException.class)
    public AuthResponse verifyLogin2fa(VerifyOtpRequest request) {
        return registerAndLoginOperations().verifyLogin2fa(request);
    }

    @Override
    public OtpChallengeResponse resendOtp(ResendOtpRequest request) {
        AuthRecoveryAndTwoFactorOperations recovery = recoveryAndTwoFactorOperations();
        return registerAndLoginOperations().resendOtp(request, recovery::passwordResetChallenge);
    }

    @Override
    public OtpChallengeResponse forgotPassword(ForgotPasswordRequest request) {
        return forgotPassword(request, null);
    }

    @Override
    public OtpChallengeResponse forgotPassword(ForgotPasswordRequest request, String source) {
        return recoveryAndTwoFactorOperations().forgotPassword(request, source);
    }

    @Override
    @Transactional(noRollbackFor = SystemException.class)
    public MessageResponse resetPassword(ResetPasswordRequest request) {
        return recoveryAndTwoFactorOperations().resetPassword(request);
    }

    @Override
    @Transactional(readOnly = true)
    public TwoFactorStatusResponse get2faStatus(String username) {
        return recoveryAndTwoFactorOperations().get2faStatus(username);
    }

    @Override
    public TwoFactorSetupResponse setup2fa(String username, TwoFactorSetupRequest request) {
        return recoveryAndTwoFactorOperations().setup2fa(username, request);
    }

    @Override
    @Transactional(noRollbackFor = SystemException.class)
    public TwoFactorStatusResponse enable2fa(String username, TwoFactorVerifyRequest request) {
        return recoveryAndTwoFactorOperations().enable2fa(username, request);
    }

    @Override
    public TwoFactorStatusResponse disable2fa(String username, TwoFactorDisableRequest request) {
        return recoveryAndTwoFactorOperations().disable2fa(username, request);
    }

    public static boolean usesTotp(AppUser user) {
        return AuthOtpOperations.usesTotp(user);
    }

    /** A random value no 6-digit code can match; short enough for BCrypt (max 72 bytes). */
    static String decoyResetSecret() {
        return AuthOtpOperations.decoyResetSecret();
    }
}
