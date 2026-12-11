package skillvia.dto;

import skillvia.entity.User;

public record SessionUserResponse(Long userId, String userCode, String fullName, String profileImageUrl) {
    public static SessionUserResponse from(User user) {
        return new SessionUserResponse(user.getUserId(), user.getUserCode(), user.getFullName(),
            user.getProfile() == null ? null : user.getProfile().getProfileImageUrl());
    }
}
