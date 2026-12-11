package skillvia.service;

import java.time.OffsetDateTime;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import skillvia.dto.UserPreferenceRequest;
import skillvia.dto.UserPreferenceResponse;
import skillvia.entity.LearningMode;
import skillvia.entity.UserPreference;
import skillvia.repository.UserPreferenceRepository;

@Service
public class UserPreferenceService {
    private static final Set<Integer> ALLOWED_SESSION_DURATIONS = Set.of(30, 45, 60, 90);

    private final UserPreferenceRepository preferenceRepository;
    private final CurrentUserService currentUserService;

    public UserPreferenceService(UserPreferenceRepository preferenceRepository,
                                 CurrentUserService currentUserService) {
        this.preferenceRepository = preferenceRepository;
        this.currentUserService = currentUserService;
    }

    @Transactional(readOnly = true)
    public UserPreferenceResponse getMyPreferences() {
        Long userId = currentUserService.getCurrentUser().getUserId();
        UserPreference preference = preferenceRepository.findByUser_UserId(userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Preferences not found"));
        return UserPreferenceResponse.from(preference);
    }

    @Transactional
    public UserPreferenceResponse upsertMyPreferences(UserPreferenceRequest request) {
        var user = currentUserService.getCurrentUser();
        Integer sessionDuration = request.sessionDuration() == null ? 60 : request.sessionDuration();
        if (!ALLOWED_SESSION_DURATIONS.contains(sessionDuration)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Session duration must be 30, 45, 60, or 90 minutes");
        }

        OffsetDateTime now = OffsetDateTime.now();
        UserPreference preference = preferenceRepository.findByUser_UserId(user.getUserId()).orElseGet(() -> {
            UserPreference created = new UserPreference();
            created.setUser(user);
            created.setCreatedAt(now);
            return created;
        });
        preference.setLearningMode(request.learningMode() == null ? LearningMode.ONLINE : request.learningMode());
        preference.setSessionDuration(sessionDuration);
        preference.setCommunicationPlatform(blankToNull(request.communicationPlatform()));
        preference.setUpdatedAt(now);
        return UserPreferenceResponse.from(preferenceRepository.save(preference));
    }

    private String blankToNull(String platform) {
        return platform == null || platform.isBlank() ? null : platform.trim();
    }
}
