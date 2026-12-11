package skillvia.dto;

import skillvia.entity.User;

public record CurrentUserResponse(Long userId, String fullName, String email, String participationType) {
    public static CurrentUserResponse from(User user) {
        return new CurrentUserResponse(user.getUserId(), user.getFullName(), user.getEmail(), user.getParticipationType());
    }
}
