package skillvia.dto;

import java.time.OffsetDateTime;
import skillvia.entity.Profile;

public record ProfileResponse(
    Long profileId,
    Long userId,
    String bio,
    String college,
    String department,
    String year,
    String location,
    String interests,
    String learningGoals,
    String preferredLearningStyle,
    String profileImageUrl,
    OffsetDateTime createdAt,
    OffsetDateTime updatedAt
) {
    public static ProfileResponse from(Profile profile, Long userId) {
        return new ProfileResponse(profile.getProfileId(), userId, profile.getBio(), profile.getCollege(),
            profile.getDepartment(), profile.getYear(), profile.getLocation(), profile.getInterests(),
            profile.getLearningGoals(), profile.getPreferredLearningStyle(), profile.getProfileImageUrl(),
            profile.getCreatedAt(), profile.getUpdatedAt());
    }
}
