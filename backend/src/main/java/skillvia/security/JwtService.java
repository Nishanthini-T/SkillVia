
package skillvia.security;

import java.util.Date;

import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;

@Service
public class JwtService {

    private final SecretKey secretKey;

    private final long expirationTimeMillis;

    public JwtService(@Value("${jwt.secret}") String secret,
                      @Value("${jwt.expiration-seconds:86400}") long expirationSeconds) {
        if (expirationSeconds <= 0) throw new IllegalArgumentException("JWT expiration must be positive");
        this.expirationTimeMillis = Math.multiplyExact(expirationSeconds, 1000L);
        byte[] keyBytes = Decoders.BASE64.decode(secret);
        this.secretKey = Keys.hmacShaKeyFor(keyBytes);
    }

    public String generateToken(String email) {

        Date currentDate = new Date();

        Date expirationDate = new Date(currentDate.getTime() + expirationTimeMillis);

        return Jwts.builder()
            .subject(email)
            .issuedAt(currentDate)
            .expiration(expirationDate)
            .id(java.util.UUID.randomUUID().toString())
            .signWith(secretKey)
            .compact();
    }

    public String generateToken(Long userId, String email) {
        return generateToken(userId, email, 0);
    }

    public String generateToken(Long userId, String email, int tokenVersion) {
        Date currentDate = new Date();
        Date expirationDate = new Date(currentDate.getTime() + expirationTimeMillis);
        return Jwts.builder()
            .subject(email)
            .claim("userId", userId)
            .claim("tokenVersion", tokenVersion)
            .issuedAt(currentDate)
            .expiration(expirationDate)
            .id(java.util.UUID.randomUUID().toString())
            .signWith(secretKey)
            .compact();
    }

    public String extractEmail(String token) {
        return extractAllClaims(token).getSubject();
    }

    public Long extractUserId(String token) {
        Object userId = extractAllClaims(token).get("userId");
        if (userId instanceof Number number) {
            return number.longValue();
        }
        throw new IllegalArgumentException("Token does not contain a valid user id");
    }

    public int extractTokenVersion(String token) {
        Object version = extractAllClaims(token).get("tokenVersion");
        if (version == null) return 0;
        if (version instanceof Number number && number.intValue() >= 0) return number.intValue();
        throw new IllegalArgumentException("Token does not contain a valid token version");
    }

    public boolean isTokenValid(String token, String email) {

        try {
            String tokenEmail = extractEmail(token);

            return tokenEmail.equals(email)
                && extractAllClaims(token)
                    .getExpiration()
                    .after(new Date());

        } catch (Exception exception) {
            return false;
        }
    }

    private Claims extractAllClaims(String token) {

        return Jwts.parser()
            .verifyWith(secretKey)
            .build()
            .parseSignedClaims(token)
            .getPayload();
    }
}
