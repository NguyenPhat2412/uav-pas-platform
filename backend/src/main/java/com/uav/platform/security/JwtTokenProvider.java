package com.uav.platform.security;

import static com.uav.platform.common.constant.SecurityConstants.DEFAULT_ROLE;

import com.uav.platform.common.util.Hashing;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.UUID;

import javax.crypto.SecretKey;

@Slf4j
@Component
public class JwtTokenProvider {

    private static final long DEFAULT_EXPIRATION_MS = 3600000L; // 1 hour
    private static final long DEFAULT_REFRESH_EXPIRATION_MS = 604800000L; // 7 days

    private final SecretKey key;
    private final long expirationMs;
    private final long refreshExpirationMs;

    @org.springframework.beans.factory.annotation.Autowired
    public JwtTokenProvider(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.expiration-ms:" + DEFAULT_EXPIRATION_MS + "}") long expirationMs,
            @Value("${app.jwt.refresh-expiration-ms:" + DEFAULT_REFRESH_EXPIRATION_MS + "}")
                    long refreshExpirationMs) {
        this.expirationMs = expirationMs;
        this.refreshExpirationMs = refreshExpirationMs;
        if (secret == null || secret.isBlank())
            throw new IllegalStateException("APP_JWT_SECRET must be configured");
        byte[] keyBytes = secret.getBytes(StandardCharsets.UTF_8);

        if (keyBytes.length < 32) {
            keyBytes = Hashing.sha256(keyBytes);
        }
        this.key = Keys.hmacShaKeyFor(keyBytes);
    }

    public JwtTokenProvider(String secret, long expirationMs) {
        this(secret, expirationMs, DEFAULT_REFRESH_EXPIRATION_MS);
    }

    public String generateToken(Long userId, String username, String email) {
        return generateToken(userId, username, email, DEFAULT_ROLE, this.expirationMs);
    }

    public String generateToken(Long userId, String username, String email, String role) {
        return generateToken(userId, username, email, role, this.expirationMs);
    }

    public String generateToken(Long userId, String username, String email, long validityMs) {
        return generateToken(userId, username, email, DEFAULT_ROLE, validityMs);
    }

    public String generateToken(
            Long userId, String username, String email, String role, long validityMs) {
        Date now = new Date();
        Date expiryDate = new Date(now.getTime() + validityMs);

        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .subject(username)
                .claim("userId", userId)
                .claim("email", email)
                .claim("role", role != null ? role : DEFAULT_ROLE)
                .issuedAt(now)
                .expiration(expiryDate)
                .signWith(key)
                .compact();
    }

    public Claims getClaimsFromToken(String token) {
        return Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
    }

    public String getUsernameFromToken(String token) {
        return getClaimsFromToken(token).getSubject();
    }

    public String getRoleFromToken(String token) {
        Claims claims = getClaimsFromToken(token);
        Object roleObj = claims.get("role");
        return roleObj != null ? roleObj.toString() : DEFAULT_ROLE;
    }

    public Long getUserIdFromToken(String token) {
        Claims claims = getClaimsFromToken(token);
        Object userIdObj = claims.get("userId");
        if (userIdObj instanceof Number number) {
            return number.longValue();
        }
        if (userIdObj != null) {
            return Long.parseLong(userIdObj.toString());
        }
        return null;
    }

    public String getTokenIdFromToken(String token) {
        try {
            Claims claims = getClaimsFromToken(token);
            String id = claims.getId();
            if (id != null && !id.isBlank()) {
                return id;
            }
        } catch (JwtException | IllegalArgumentException unreadable) {
            // Not a token we can parse: fall back to hashing it so it can still be blacklisted.
        }

        // Fallback: SHA-256 hash of token string
        return Hashing.sha256Hex(token);
    }

    public Date getExpirationFromToken(String token) {
        return getClaimsFromToken(token).getExpiration();
    }

    public boolean validateToken(String token) {
        if (token == null || token.isBlank()) {
            return false;
        }
        try {
            Jwts.parser().verifyWith(key).build().parseSignedClaims(token);
            return true;
        } catch (JwtException | IllegalArgumentException e) {
            log.warn("Invalid JWT token: {}", e.getMessage());
            return false;
        }
    }

    public long getExpirationMs() {
        return expirationMs;
    }

    public long getRefreshExpirationMs() {
        return refreshExpirationMs;
    }
}
