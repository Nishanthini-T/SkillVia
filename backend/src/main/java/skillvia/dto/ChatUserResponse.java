package skillvia.dto;

import skillvia.entity.User;

public record ChatUserResponse(Long userId, String userCode, String fullName, String profileImageUrl) {
    public static ChatUserResponse from(User user) {
        return new ChatUserResponse(user.getUserId(), user.getUserCode(), user.getFullName(),
            user.getProfile() == null ? null : user.getProfile().getProfileImageUrl());
    }
}
