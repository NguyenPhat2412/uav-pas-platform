package com.uav.platform.service;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.uav.platform.dao.IInvalidatedTokenDao;
import com.uav.platform.entity.InvalidatedToken;
import com.uav.platform.security.JwtTokenProvider;
import com.uav.platform.service.impl.InvalidatedTokenServiceImpl;

import io.jsonwebtoken.MalformedJwtException;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataAccessResourceFailureException;

import java.util.Date;

@ExtendWith(MockitoExtension.class)
@DisplayName("InvalidatedTokenService Unit Tests")
class InvalidatedTokenServiceTest {

    @Mock private IInvalidatedTokenDao invalidatedTokenRepository;

    @Mock private JwtTokenProvider jwtTokenProvider;

    private InvalidatedTokenService invalidatedTokenService;

    @BeforeEach
    void setUp() {
        invalidatedTokenService =
                new InvalidatedTokenServiceImpl(invalidatedTokenRepository, jwtTokenProvider);
    }

    @Test
    @DisplayName("invalidate should extract token ID and persist in blacklist")
    void invalidate_Success() {
        String token = "sample-jwt-token";
        when(jwtTokenProvider.getTokenIdFromToken(token)).thenReturn("jti-12345");
        when(jwtTokenProvider.getExpirationFromToken(token))
                .thenReturn(new Date(System.currentTimeMillis() + 3600000));
        when(invalidatedTokenRepository.existsByTokenId("jti-12345")).thenReturn(false);

        invalidatedTokenService.invalidate(token);

        verify(invalidatedTokenRepository).save(any(InvalidatedToken.class));
    }

    @Test
    @DisplayName("isInvalidated should return true if token is found in repository")
    void isInvalidated_ChecksRepository() {
        String token = "blacklisted-token";
        when(jwtTokenProvider.getTokenIdFromToken(token)).thenReturn("jti-999");
        when(invalidatedTokenRepository.existsByTokenId("jti-999")).thenReturn(true);

        assertTrue(invalidatedTokenService.isInvalidated(token));
    }

    @Test
    @DisplayName("purgeExpiredTokens should call repository deleteExpiredTokens")
    void purgeExpiredTokens_Success() {
        when(invalidatedTokenRepository.deleteExpiredTokens(any())).thenReturn(5);

        invalidatedTokenService.purgeExpiredTokens();

        verify(invalidatedTokenRepository).deleteExpiredTokens(any());
    }

    @Test
    @DisplayName(
            "invalidate propagates DB failures instead of silently leaving revoked token active")
    void invalidate_PropagatesDatabaseFailureInsteadOfSwallowing() {
        String token = "valid-jwt";
        when(jwtTokenProvider.getTokenIdFromToken(token)).thenReturn("jti-db-fail");
        when(jwtTokenProvider.getExpirationFromToken(token))
                .thenReturn(new Date(System.currentTimeMillis() + 60_000));
        when(invalidatedTokenRepository.existsByTokenId("jti-db-fail")).thenReturn(false);
        when(invalidatedTokenRepository.save(any(InvalidatedToken.class)))
                .thenThrow(new DataAccessResourceFailureException("DB down"));

        assertThrows(
                DataAccessResourceFailureException.class,
                () -> invalidatedTokenService.invalidate(token));
    }

    @Test
    @DisplayName("invalidate skips malformed JWT cleanly without writing to DB")
    void invalidate_SkipsMalformedJwtWithoutDatabaseWrite() {
        String token = "not-a-jwt";
        when(jwtTokenProvider.getTokenIdFromToken(token)).thenReturn("hash-fallback");
        when(jwtTokenProvider.getExpirationFromToken(token))
                .thenThrow(new MalformedJwtException("bad jwt"));

        assertDoesNotThrow(() -> invalidatedTokenService.invalidate(token));
        verify(invalidatedTokenRepository, never()).save(any());
    }

    @Test
    @DisplayName("isInvalidated propagates DB failure instead of failing open as false")
    void isInvalidated_PropagatesDatabaseFailureInsteadOfFailingOpen() {
        String token = "revoked-token";
        when(jwtTokenProvider.getTokenIdFromToken(token)).thenReturn("jti-revoked");
        when(invalidatedTokenRepository.existsByTokenId("jti-revoked"))
                .thenThrow(new DataAccessResourceFailureException("DB timeout"));

        assertThrows(
                DataAccessResourceFailureException.class,
                () -> invalidatedTokenService.isInvalidated(token));
    }
}
