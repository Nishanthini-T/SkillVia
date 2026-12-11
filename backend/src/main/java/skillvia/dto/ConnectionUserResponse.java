package skillvia.dto;

import skillvia.entity.User;

public record ConnectionUserResponse(Long userId, String userCode, String fullName,
                                    String email, String participationType, String profileImageUrl) {
    public static ConnectionUserResponse from(User user) {
        return new ConnectionUserResponse(user.getUserId(), user.getUserCode(), user.getFullName(),
            user.getEmail(), user.getParticipationType(), user.getProfile() == null
                ? null : user.getProfile().getProfileImageUrl());
    }
}
