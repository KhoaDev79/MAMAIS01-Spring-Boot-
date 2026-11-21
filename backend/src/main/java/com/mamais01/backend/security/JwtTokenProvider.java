package com.mamais01.backend.security;

import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

/**
 * JWT token provider — generates and validates tokens.
 * Uses the same secret as the Next.js middleware (JWT_SECRET)
 * to ensure token compatibility during migration.
 */
@Component
public class JwtTokenProvider {

    private final SecretKey key;
    private final long expirationMs;

    public JwtTokenProvider(
            @Value("${jwt.secret}") String secret,
            @Value("${jwt.expiration}") long expirationMs) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expirationMs = expirationMs;
    }

    /**
     * Generate JWT token with user ID in payload.
     * Payload format: { "id": "userId" } — matching the Node.js jwt.sign({ id }, secret)
     */
    public String generateToken(String userId) {
        return generateToken(userId, null);
    }

    /**
     * Token kèm "phiên bản mật khẩu" (pwc = thời điểm đổi mật khẩu gần nhất, mili-giây; 0 = chưa đổi). Đổi mật khẩu → mọi
     * token mang pwc cũ hết tác dụng ngay, kể cả token cấp CÙNG GIÂY với lúc đổi (iat chỉ chính xác tới giây).
     */
    public String generateToken(String userId, java.time.Instant passwordChangedAt) {
        Date now = new Date();
        Date expiryDate = new Date(now.getTime() + expirationMs);

        return Jwts.builder()
                .claim("id", userId)
                .claim("pwc", passwordChangedAt == null ? 0L : passwordChangedAt.toEpochMilli())
                .issuedAt(now)
                .expiration(expiryDate)
                .signWith(key)
                .compact();
    }

    /**
     * Extract user ID from JWT token.
     */
    public String getUserIdFromToken(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();
        return claims.get("id", String.class);
    }

    /** Thời điểm cấp token (claim "iat", độ chính xác tới giây). */
    public java.time.Instant getIssuedAt(String token) {
        Date iat = Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload().getIssuedAt();
        return iat == null ? java.time.Instant.EPOCH : iat.toInstant();
    }

    /**
     * Validate JWT token.
     */
    public boolean validateToken(String token) {
        try {
            Jwts.parser()
                    .verifyWith(key)
                    .build()
                    .parseSignedClaims(token);
            return true;
        } catch (JwtException | IllegalArgumentException e) {
            return false;
        }
    }

    /** Phiên bản mật khẩu trong token; null = token cũ chưa có (kiểm tra bằng iat như trước). */
    public Long getPasswordVersion(String token) {
        Object v = Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload().get("pwc");
        return v instanceof Number n ? n.longValue() : null;
    }
}
