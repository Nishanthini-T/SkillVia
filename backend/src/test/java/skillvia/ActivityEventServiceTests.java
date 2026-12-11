package skillvia;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import skillvia.controller.ActivityEventController;
import skillvia.entity.ActivityEvent;
import skillvia.entity.User;
import skillvia.repository.ActivityEventRepository;
import skillvia.repository.UserRepository;
import skillvia.service.ActivityEventService;

class ActivityEventServiceTests {
    private ActivityEventRepository events;
    private UserRepository users;
    private ActivityEventService service;
    private User actor;
    private User recipient;

    @BeforeEach
    void setUp() {
        events = mock(ActivityEventRepository.class);
        users = mock(UserRepository.class);
        service = new ActivityEventService(events, users);
        actor = user(1L, true);
        recipient = user(2L, true);
        when(users.findById(2L)).thenReturn(Optional.of(recipient));
    }

    @Test
    void recordsEventForActiveRecipientWithCorrectActorAndOperationDetails() {
        service.record(2L, actor, ActivityEventService.CONNECTION_REQUEST_SENT,
            "CONNECTION", 44L, "A request arrived.");
        var captured = org.mockito.ArgumentCaptor.forClass(ActivityEvent.class);
        verify(events).save(captured.capture());
        ActivityEvent event = captured.getValue();
        assertSame(recipient, event.getUser());
        assertSame(actor, event.getActor());
        assertEquals(ActivityEventService.CONNECTION_REQUEST_SENT, event.getEventType());
        assertEquals("CONNECTION", event.getEntityType());
        assertEquals(44L, event.getEntityId());
        assertNotNull(event.getCreatedAt());
    }

    @Test
    void safelySkipsMissingInactiveAndActorRecipients() {
        service.record(1L, actor, "X", "Y", 1L, "self");
        service.record(null, actor, "X", "Y", 1L, "missing id");
        when(users.findById(3L)).thenReturn(Optional.empty());
        service.record(3L, actor, "X", "Y", 1L, "deleted user");
        User inactive = user(4L, false);
        when(users.findById(4L)).thenReturn(Optional.of(inactive));
        service.record(4L, actor, "X", "Y", 1L, "inactive user");
        verify(events, never()).save(any());
    }

    @Test
    void listingIsUserScopedAndUsesStableNewestFirstOrdering() {
        when(events.findAllByUser_UserId(eq(2L), any(PageRequest.class)))
            .thenReturn(new PageImpl<>(java.util.List.of(), PageRequest.of(3, 7), 0));
        var response = service.listMine(2L, 3, 7);
        assertEquals(3, response.page());
        assertEquals(7, response.size());
        var captured = org.mockito.ArgumentCaptor.forClass(PageRequest.class);
        verify(events).findAllByUser_UserId(eq(2L), captured.capture());
        assertEquals(Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("activityId")), captured.getValue().getSort());
    }

    @Test
    void activityControllerExposesOnlyTheAuthenticatedGetListing() {
        assertTrue(java.util.Arrays.stream(ActivityEventController.class.getDeclaredMethods())
            .anyMatch(method -> method.isAnnotationPresent(org.springframework.web.bind.annotation.GetMapping.class)));
        assertFalse(java.util.Arrays.stream(ActivityEventController.class.getDeclaredMethods())
            .anyMatch(method -> method.isAnnotationPresent(org.springframework.web.bind.annotation.PostMapping.class)));
    }

    private static User user(Long id, boolean active) {
        User user = new User();
        user.setUserId(id);
        user.setFullName("User " + id);
        user.setIsActive(active);
        return user;
    }
}
