package skillvia;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.time.OffsetDateTime;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import skillvia.dto.UserPreferenceRequest;
import skillvia.entity.LearningMode;
import skillvia.entity.User;
import skillvia.entity.UserPreference;
import skillvia.repository.UserPreferenceRepository;
import skillvia.service.CurrentUserService;
import skillvia.service.UserPreferenceService;

class UserPreferenceServiceTests {
    private UserPreferenceRepository preferences;
    private CurrentUserService currentUserService;
    private UserPreferenceService service;
    private User user;

    @BeforeEach
    void setUp() {
        preferences = mock(UserPreferenceRepository.class);
        currentUserService = mock(CurrentUserService.class);
        user = new User();
        user.setUserId(17L);
        when(currentUserService.getCurrentUser()).thenReturn(user);
        service = new UserPreferenceService(preferences, currentUserService);
    }

    @Test
    void createsPreferencesWithDatabaseDefaultsWhenFieldsAreOmitted() {
        when(preferences.findByUser_UserId(17L)).thenReturn(Optional.empty());
        when(preferences.save(any(UserPreference.class))).thenAnswer(invocation -> {
            UserPreference saved = invocation.getArgument(0);
            saved.setPreferenceId(3L);
            return saved;
        });

        var response = service.upsertMyPreferences(new UserPreferenceRequest(null, null, null));

        assertEquals(LearningMode.ONLINE, response.learningMode());
        assertEquals(60, response.sessionDuration());
        assertNull(response.communicationPlatform());
        var captor = org.mockito.ArgumentCaptor.forClass(UserPreference.class);
        verify(preferences).save(captor.capture());
        assertEquals(17L, captor.getValue().getUser().getUserId());
        assertNotNull(captor.getValue().getCreatedAt());
        assertNotNull(captor.getValue().getUpdatedAt());
    }

    @Test
    void updatesExistingPreferencesAndRejectsUnsupportedDurations() {
        UserPreference existing = new UserPreference();
        existing.setPreferenceId(3L);
        existing.setUser(user);
        existing.setCreatedAt(OffsetDateTime.now().minusDays(1));
        when(preferences.findByUser_UserId(17L)).thenReturn(Optional.of(existing));
        when(preferences.save(any(UserPreference.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var response = service.upsertMyPreferences(new UserPreferenceRequest(LearningMode.BOTH, 45, "  Zoom  "));
        assertEquals(LearningMode.BOTH, response.learningMode());
        assertEquals(45, response.sessionDuration());
        assertEquals("Zoom", response.communicationPlatform());
        assertNotNull(response.updatedAt());

        assertEquals(400, assertThrows(ResponseStatusException.class,
            () -> service.upsertMyPreferences(new UserPreferenceRequest(LearningMode.ONLINE, 31, null)))
            .getStatusCode().value());
        verify(preferences, times(1)).save(existing);
    }

    @Test
    void missingPreferencesReturnNotFound() {
        when(preferences.findByUser_UserId(17L)).thenReturn(Optional.empty());
        assertEquals(404, assertThrows(ResponseStatusException.class, service::getMyPreferences)
            .getStatusCode().value());
    }
}
