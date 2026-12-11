package skillvia;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.server.ResponseStatusException;
import skillvia.dto.LoginRequest;
import skillvia.dto.RegisterRequest;
import skillvia.entity.User;
import skillvia.repository.UserRepository;
import skillvia.security.JwtService;
import skillvia.security.AuthenticatedPrincipal;
import skillvia.service.UserService;
import skillvia.service.CurrentUserService;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

class UserServiceTests {
    private UserRepository users;
    private JwtService jwt;
    private UserService service;

    @BeforeEach
    void setUp() {
        users = mock(UserRepository.class);
        jwt = mock(JwtService.class);
        service = new UserService(users, new BCryptPasswordEncoder(), jwt);
    }

    @Test
    void registrationStoresBcryptHash() {
        RegisterRequest request = new RegisterRequest();
        request.setFullName("Test User");
        request.setEmail("person@example.com");
        request.setPassword("strong-password");
        request.setParticipationType("BOTH");
        when(users.existsByEmail(request.getEmail())).thenReturn(false);

        service.registerUser(request);

        var captor = org.mockito.ArgumentCaptor.forClass(User.class);
        verify(users).save(captor.capture());
        assertNotEquals(request.getPassword(), captor.getValue().getPasswordHash());
        assertTrue(new BCryptPasswordEncoder().matches(request.getPassword(), captor.getValue().getPasswordHash()));
    }

    @Test
    void duplicateRegistrationReturnsConflict() {
        RegisterRequest request = new RegisterRequest();
        request.setEmail("person@example.com");
        when(users.existsByEmail(request.getEmail())).thenReturn(true);

        var exception = assertThrows(ResponseStatusException.class, () -> service.registerUser(request));
        assertEquals(409, exception.getStatusCode().value());
        verify(users, never()).save(any());
    }

    @Test
    void correctLoginReturnsTokenAndWrongPasswordIsUnauthorized() {
        User user = new User();
        user.setUserId(7L);
        user.setEmail("person@example.com");
        user.setFullName("Test User");
        user.setParticipationType("BOTH");
        user.setIsActive(true);
        user.setPasswordHash(new BCryptPasswordEncoder().encode("correct-password"));
        when(users.findByEmail(user.getEmail())).thenReturn(Optional.of(user));
        when(jwt.generateToken(user.getUserId(), user.getEmail(), user.getTokenVersion())).thenReturn("signed-token");
        LoginRequest request = new LoginRequest();
        request.setEmail(user.getEmail());
        request.setPassword("correct-password");

        assertEquals("signed-token", service.loginUser(request).getToken());

        request.setPassword("wrong-password");
        var exception = assertThrows(ResponseStatusException.class, () -> service.loginUser(request));
        assertEquals(401, exception.getStatusCode().value());
    }

    @Test
    void currentUserIsLoadedByAuthenticatedDatabaseId() {
        User expected = new User();
        expected.setUserId(7L);
        expected.setEmail("person@example.com");
        when(users.findById(7L)).thenReturn(Optional.of(expected));
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
            new AuthenticatedPrincipal(7L, "person@example.com"), null, java.util.List.of()));

        try {
            assertSame(expected, new CurrentUserService(users).getCurrentUser());
            verify(users).findById(7L);
        } finally {
            SecurityContextHolder.clearContext();
        }
    }
}
