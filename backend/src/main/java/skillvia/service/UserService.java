
package skillvia.service;

import java.time.OffsetDateTime;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import skillvia.dto.LoginRequest;
import skillvia.dto.LoginResponse;
import skillvia.dto.RegisterRequest;
import skillvia.entity.User;
import skillvia.repository.UserRepository;
import skillvia.security.JwtService;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public UserService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService) {

        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    // USER REGISTRATION
    public String registerUser(RegisterRequest request) {

        if (userRepository.existsByEmail(request.getEmail())) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Email is already registered"
            );
        }

        User user = new User();

        user.setFullName(request.getFullName());
        user.setEmail(request.getEmail());
        user.setPasswordHash(
            passwordEncoder.encode(request.getPassword())
        );
        user.setParticipationType(request.getParticipationType());
        user.setIsActive(true);

        OffsetDateTime now = OffsetDateTime.now();

        user.setCreatedAt(now);
        user.setUpdatedAt(now);

        userRepository.save(user);

        return "Registration successful!";
    }

    // USER LOGIN
    public LoginResponse loginUser(LoginRequest request) {

        User user = userRepository.findByEmail(request.getEmail())
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Invalid email or password"
            ));

        if (!Boolean.TRUE.equals(user.getIsActive())) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Account is inactive"
            );
        }

        boolean passwordMatches = passwordEncoder.matches(
            request.getPassword(),
            user.getPasswordHash()
        );

        if (!passwordMatches) {
            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Invalid email or password"
            );
        }

        // Generate JWT after successful login
        String token = jwtService.generateToken(user.getUserId(), user.getEmail(), user.getTokenVersion());

        return new LoginResponse(
            user.getUserId(),
            user.getFullName(),
            user.getEmail(),
            user.getParticipationType(),
            token,
            "Login successful!"
        );
    }

    public void revokeTokens(User user) {
        user.setTokenVersion(Math.addExact(user.getTokenVersion(), 1));
        userRepository.save(user);
    }
}
