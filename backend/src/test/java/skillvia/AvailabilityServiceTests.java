package skillvia;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.time.DayOfWeek;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import skillvia.dto.AvailabilityCreateRequest;
import skillvia.dto.AvailabilityUpdateRequest;
import skillvia.entity.AvailabilityStatus;
import skillvia.entity.User;
import skillvia.entity.UserAvailability;
import skillvia.repository.UserAvailabilityRepository;
import skillvia.service.AvailabilityService;
import skillvia.service.CurrentUserService;

class AvailabilityServiceTests {
    private UserAvailabilityRepository availabilities;
    private CurrentUserService currentUserService;
    private AvailabilityService service;
    private User user;

    @BeforeEach
    void setUp() {
        availabilities = mock(UserAvailabilityRepository.class);
        currentUserService = mock(CurrentUserService.class);
        user = new User();
        user.setUserId(22L);
        when(currentUserService.getCurrentUser()).thenReturn(user);
        service = new AvailabilityService(availabilities, currentUserService);
    }

    @Test
    void createsAvailabilityWithDefaultStatusAndAllowsMultipleSlotsPerDay() {
        when(availabilities.save(any(UserAvailability.class))).thenAnswer(invocation -> {
            UserAvailability saved = invocation.getArgument(0);
            saved.setAvailabilityId(9L);
            return saved;
        });
        var first = service.addAvailability(new AvailabilityCreateRequest(
            DayOfWeek.MONDAY, LocalTime.of(9, 0), LocalTime.of(10, 0), null));
        var second = service.addAvailability(new AvailabilityCreateRequest(
            DayOfWeek.MONDAY, LocalTime.of(10, 0), LocalTime.of(11, 0), AvailabilityStatus.UNAVAILABLE));

        assertEquals(AvailabilityStatus.AVAILABLE, first.availabilityStatus());
        assertEquals(AvailabilityStatus.UNAVAILABLE, second.availabilityStatus());
        var captor = org.mockito.ArgumentCaptor.forClass(UserAvailability.class);
        verify(availabilities, times(2)).save(captor.capture());
        assertTrue(captor.getAllValues().stream().allMatch(slot -> slot.getUser().getUserId().equals(22L)));
    }

    @Test
    void rejectsOvernightAndEqualTimeRanges() {
        assertEquals(400, assertThrows(ResponseStatusException.class,
            () -> service.addAvailability(new AvailabilityCreateRequest(DayOfWeek.MONDAY,
                LocalTime.of(22, 0), LocalTime.of(2, 0), null))).getStatusCode().value());
        assertEquals(400, assertThrows(ResponseStatusException.class,
            () -> service.addAvailability(new AvailabilityCreateRequest(DayOfWeek.MONDAY,
                LocalTime.of(9, 0), LocalTime.of(9, 0), null))).getStatusCode().value());
        verify(availabilities, never()).save(any());
    }

    @Test
    void updatesAndDeletesOnlyAuthenticatedUsersSlots() {
        UserAvailability slot = slot(31L);
        when(availabilities.findByAvailabilityIdAndUser_UserId(31L, 22L)).thenReturn(Optional.of(slot));
        when(availabilities.save(any(UserAvailability.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var updated = service.updateAvailability(31L,
            new AvailabilityUpdateRequest(DayOfWeek.TUESDAY, null, null, AvailabilityStatus.UNAVAILABLE));
        assertEquals(DayOfWeek.TUESDAY, updated.availableDay());
        assertEquals(LocalTime.of(9, 0), updated.startTime());
        assertEquals(AvailabilityStatus.UNAVAILABLE, updated.availabilityStatus());
        service.deleteAvailability(31L);
        verify(availabilities).delete(slot);

        when(availabilities.findByAvailabilityIdAndUser_UserId(99L, 22L)).thenReturn(Optional.empty());
        assertEquals(404, assertThrows(ResponseStatusException.class,
            () -> service.updateAvailability(99L, new AvailabilityUpdateRequest(null, null, null,
                AvailabilityStatus.UNAVAILABLE))).getStatusCode().value());
        assertEquals(404, assertThrows(ResponseStatusException.class,
            () -> service.deleteAvailability(99L)).getStatusCode().value());
    }

    @Test
    void validatesMergedTimesAndRejectsEmptyUpdates() {
        UserAvailability slot = slot(31L);
        when(availabilities.findByAvailabilityIdAndUser_UserId(31L, 22L)).thenReturn(Optional.of(slot));
        assertEquals(400, assertThrows(ResponseStatusException.class,
            () -> service.updateAvailability(31L,
                new AvailabilityUpdateRequest(null, null, LocalTime.of(8, 0), null)))
            .getStatusCode().value());
        assertEquals(400, assertThrows(ResponseStatusException.class,
            () -> service.updateAvailability(31L, new AvailabilityUpdateRequest(null, null, null, null)))
            .getStatusCode().value());
        verify(availabilities, never()).save(any());
    }

    @Test
    void listsOnlyCurrentUsersAvailability() {
        when(availabilities.findAllByUser_UserIdOrderByAvailableDayAscStartTimeAsc(22L))
            .thenReturn(List.of(slot(31L)));
        assertEquals(1, service.getMyAvailability().size());
        verify(availabilities).findAllByUser_UserIdOrderByAvailableDayAscStartTimeAsc(22L);
    }

    private UserAvailability slot(Long id) {
        UserAvailability slot = new UserAvailability();
        slot.setAvailabilityId(id);
        slot.setUser(user);
        slot.setAvailableDay(DayOfWeek.MONDAY);
        slot.setStartTime(LocalTime.of(9, 0));
        slot.setEndTime(LocalTime.of(10, 0));
        slot.setAvailabilityStatus(AvailabilityStatus.AVAILABLE);
        return slot;
    }
}
