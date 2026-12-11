package skillvia;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.util.Date;
import org.junit.jupiter.api.Test;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import skillvia.security.JwtService;
import skillvia.security.JwtAuthenticationFilter;
import skillvia.security.AuthenticatedPrincipal;
import skillvia.entity.User;
import skillvia.repository.UserRepository;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;

class JwtServiceTests {
    private static final String TEST_SECRET = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";

    @Test
    void generatedTokenContainsUserIdentityAndIsValid() {
        JwtService service = new JwtService(TEST_SECRET, 3600);
        String token = service.generateToken(42L, "person@example.com");

        assertEquals(42L, service.extractUserId(token));
        assertTrue(service.isTokenValid(token, "person@example.com"));
        assertFalse(service.isTokenValid(token, "other@example.com"));
    }

    @Test
    void configuredExpirationIsAppliedToIssuedTokens() {
        JwtService service = new JwtService(TEST_SECRET, 75);
        String token = service.generateToken(8L, "person@example.com", 0);
        var key = Keys.hmacShaKeyFor(Decoders.BASE64.decode(TEST_SECRET));
        var claims = Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();

        assertEquals(75_000L, claims.getExpiration().getTime() - claims.getIssuedAt().getTime());
        assertNotNull(claims.getId());
    }

    @Test
    void expiredTokenIsRejected() {
        var key = Keys.hmacShaKeyFor(Decoders.BASE64.decode(TEST_SECRET));
        String token = Jwts.builder()
            .subject("person@example.com")
            .claim("userId", 42L)
            .issuedAt(new Date(System.currentTimeMillis() - 10_000))
            .expiration(new Date(System.currentTimeMillis() - 1_000))
            .signWith(key)
            .compact();

        assertFalse(new JwtService(TEST_SECRET, 3600).isTokenValid(token, "person@example.com"));
    }

    @Test
    void filterLoadsIdentityFromDatabaseForValidToken() throws Exception {
        JwtService service = new JwtService(TEST_SECRET, 3600);
        UserRepository repository = mock(UserRepository.class);
        User user = new User();
        user.setUserId(42L);
        user.setEmail("person@example.com");
        user.setIsActive(true);
        user.setTokenVersion(2);
        when(repository.findById(42L)).thenReturn(java.util.Optional.of(user));
        String token = service.generateToken(42L, user.getEmail(), user.getTokenVersion());
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(service, repository);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer " + token);
        MockHttpServletResponse response = new MockHttpServletResponse();

        try {
            filter.doFilter(request, response, (req, res) -> {});
            var authentication = SecurityContextHolder.getContext().getAuthentication();
            assertNotNull(authentication);
            assertEquals(42L, ((AuthenticatedPrincipal) authentication.getPrincipal()).userId());
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void logoutTokenVersionInvalidatesPreviouslyIssuedToken() throws Exception {
        JwtService service = new JwtService(TEST_SECRET, 1);
        String token = service.generateToken(42L, "person@example.com", 0);
        assertEquals(0, service.extractTokenVersion(token));

        User user = new User();
        user.setUserId(42L);
        user.setEmail("person@example.com");
        user.setIsActive(true);
        user.setTokenVersion(1);
        UserRepository repository = mock(UserRepository.class);
        when(repository.findById(42L)).thenReturn(java.util.Optional.of(user));
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(service, repository);
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer " + token);
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(request, response, (req, res) -> fail("Revoked token must not reach the endpoint"));
        assertEquals(401, response.getStatus());
    }
}
