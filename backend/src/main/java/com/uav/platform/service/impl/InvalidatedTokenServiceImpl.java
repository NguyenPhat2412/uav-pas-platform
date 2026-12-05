package com.uav.platform.service.impl;

import com.uav.platform.dao.IInvalidatedTokenDao;
import com.uav.platform.entity.InvalidatedToken;
import com.uav.platform.security.JwtTokenProvider;
import com.uav.platform.service.InvalidatedTokenService;

import io.jsonwebtoken.JwtException;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Date;

@Slf4j
@Service
@Transactional
@RequiredArgsConstructor
public class InvalidatedTokenServiceImpl implements InvalidatedTokenService {

    private final IInvalidatedTokenDao invalidatedTokenRepository;
    private final JwtTokenProvider jwtTokenProvider;

    @Override
    public void invalidate(String token) {
        if (token == null || token.isBlank()) {
            return;
        }
        String tokenId = jwtTokenProvider.getTokenIdFromToken(token);
        Date expiration;
        try {
            expiration = jwtTokenProvider.getExpirationFromToken(token);
        } catch (JwtException | IllegalArgumentException e) {
            log.warn("Skipping invalidation of unparseable JWT {}: {}", tokenId, e.getMessage());
            return;
        }
        Instant expiryInstant =
                expiration != null ? expiration.toInstant() : Instant.now().plusSeconds(86400);

        if (!invalidatedTokenRepository.existsByTokenId(tokenId)) {
            invalidatedTokenRepository.save(new InvalidatedToken(tokenId, expiryInstant));
            log.info("Token successfully invalidated: {}", tokenId);
        }
    }

    @Override
    public void invalidate(String tokenId, Instant expiryTime) {
        if (tokenId == null || tokenId.isBlank()) return;
        if (!invalidatedTokenRepository.existsByTokenId(tokenId)) {
            invalidatedTokenRepository.save(new InvalidatedToken(tokenId, expiryTime));
        }
    }

    @Override
    @Transactional(readOnly = true)
    public boolean isInvalidated(String token) {
        if (token == null || token.isBlank()) {
            return false;
        }
        String tokenId = jwtTokenProvider.getTokenIdFromToken(token);
        return invalidatedTokenRepository.existsByTokenId(tokenId);
    }

    @Override
    @Scheduled(cron = "0 0 * * * *") // Runs every hour
    public void purgeExpiredTokens() {
        int deleted = invalidatedTokenRepository.deleteExpiredTokens(Instant.now());
        if (deleted > 0) {
            log.info("Purged {} expired invalidated tokens", deleted);
        }
    }
}
