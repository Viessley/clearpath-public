package com.clearpath.backend.config;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.util.Date;

/**
 * JwtService — single source of truth for issuing and verifying JWTs.
 *
 * The signing key is read from the {@code jwt.secret} property, which production
 * supplies via the JWT_SECRET environment variable. The literal fallback exists
 * only so local dev runs without configuration; it must never be relied on in prod.
 */
@Component
public class JwtService {

    private static final long EXPIRATION_MS = 86_400_000L; // 24h

    private final SecretKey key;

    public JwtService(
            @Value("${jwt.secret:clearpath-local-dev-only-secret-min-32-characters-long}") String secret) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes());
    }

    public String generateToken(String email, Long userId) {
        return Jwts.builder()
                .setSubject(email)
                .claim("userId", userId)
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + EXPIRATION_MS))
                .signWith(key)
                .compact();
    }

    /**
     * Verify the token's signature + expiry and return its {@code userId} claim.
     * Returns null for any invalid, tampered, or expired token.
     */
    public Long parseUserId(String token) {
        try {
            Claims claims = Jwts.parserBuilder()
                    .setSigningKey(key)
                    .build()
                    .parseClaimsJws(token)
                    .getBody();
            Object uid = claims.get("userId");
            if (uid instanceof Number n) {
                return n.longValue();
            }
            return uid == null ? null : Long.parseLong(uid.toString());
        } catch (JwtException | IllegalArgumentException e) {
            return null;
        }
    }
}
