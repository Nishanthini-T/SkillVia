
package skillvia.dto;

public class LoginResponse {

    private Long userId;
    private String fullName;
    private String email;
    private String participationType;
    private String token;
    private String message;

    public LoginResponse(
            Long userId,
            String fullName,
            String email,
            String participationType,
            String token,
            String message) {

        this.userId = userId;
        this.fullName = fullName;
        this.email = email;
        this.participationType = participationType;
        this.token = token;
        this.message = message;
    }

    public Long getUserId() {
        return userId;
    }

    public String getFullName() {
        return fullName;
    }

    public String getEmail() {
        return email;
    }

    public String getParticipationType() {
        return participationType;
    }

    public String getToken() {
        return token;
    }

    public String getMessage() {
        return message;
    }
}
