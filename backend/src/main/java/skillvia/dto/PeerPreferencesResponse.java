package skillvia.dto;

import skillvia.entity.UserPreference;

public record PeerPreferencesResponse(String learningMode, Integer sessionDuration,
                                      String communicationPlatform) {
    public static PeerPreferencesResponse from(UserPreference preference) {
        return new PeerPreferencesResponse(
            preference.getLearningMode() == null ? null : preference.getLearningMode().name(),
            preference.getSessionDuration(), preference.getCommunicationPlatform());
    }
}
