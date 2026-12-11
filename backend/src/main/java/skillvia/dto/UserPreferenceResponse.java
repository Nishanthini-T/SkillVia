package skillvia.dto;

import java.time.OffsetDateTime;
import skillvia.entity.LearningMode;
import skillvia.entity.UserPreference;

public record UserPreferenceResponse(Long preferenceId, LearningMode learningMode, Integer sessionDuration,
                                     String communicationPlatform, OffsetDateTime createdAt,
                                     OffsetDateTime updatedAt) {
    public static UserPreferenceResponse from(UserPreference preference) {
        return new UserPreferenceResponse(preference.getPreferenceId(), preference.getLearningMode(),
            preference.getSessionDuration(), preference.getCommunicationPlatform(), preference.getCreatedAt(),
            preference.getUpdatedAt());
    }
}
