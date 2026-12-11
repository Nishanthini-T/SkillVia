
package skillvia.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import skillvia.security.AuthRateLimitService;
import skillvia.entity.User;

import jakarta.validation.Valid;
import skillvia.dto.LoginRequest;
import skillvia.dto.LoginResponse;
import skillvia.dto.RegisterRequest;
import skillvia.dto.CurrentUserResponse;
import skillvia.service.UserService;
import skillvia.service.CurrentUserService;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;
    private final CurrentUserService currentUserService;
    private final AuthRateLimitService authRateLimitService;

    public UserController(UserService userService, CurrentUserService currentUserService,
                          AuthRateLimitService authRateLimitService) {
        this.userService = userService;
        this.currentUserService = currentUserService;
        this.authRateLimitService = authRateLimitService;
    }

    // REGISTRATION API
    @PostMapping("/register")
    public ResponseEntity<String> registerUser(
            @Valid @RequestBody RegisterRequest request) {

        authRateLimitService.checkAccount(AuthRateLimitService.Operation.REGISTER, request.getEmail());

        String response = userService.registerUser(request);

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }

    // LOGIN API
    @PostMapping("/login")
    public ResponseEntity<LoginResponse> loginUser(
            @Valid @RequestBody LoginRequest request) {

        authRateLimitService.checkAccount(AuthRateLimitService.Operation.LOGIN, request.getEmail());

        LoginResponse response = userService.loginUser(request);

        return ResponseEntity.ok(response);
    }

    @org.springframework.web.bind.annotation.GetMapping("/me")
    public CurrentUserResponse currentUser() {
        return CurrentUserResponse.from(currentUserService.getCurrentUser());
    }

    @org.springframework.web.bind.annotation.PostMapping("/logout")
    public ResponseEntity<Void> logout() {
        userService.revokeTokens(currentUserService.getCurrentUser());
        return ResponseEntity.noContent().build();
    }
}
