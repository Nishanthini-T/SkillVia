package skillvia;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import skillvia.dto.ExchangeSessionCreateRequest;
import skillvia.dto.ExchangeSessionUpdateRequest;
import skillvia.dto.SessionTopicRequest;
import skillvia.entity.Connection;
import skillvia.entity.ConnectionStatus;
import skillvia.entity.ExchangeSession;
import skillvia.entity.ExchangeSessionStatus;
import skillvia.entity.ExchangeType;
import skillvia.entity.SessionTopic;
import skillvia.entity.Skill;
import skillvia.entity.User;
import skillvia.repository.ConnectionRepository;
import skillvia.repository.ExchangeSessionRepository;
import skillvia.repository.SessionTopicRepository;
import skillvia.repository.SkillRepository;
import skillvia.repository.UserRepository;
import skillvia.service.CurrentUserService;
import skillvia.service.ExchangeSessionService;
import skillvia.service.ActivityEventService;

class ExchangeSessionServiceTests {
    private ExchangeSessionRepository sessions;
    private SessionTopicRepository topics;
    private ConnectionRepository connections;
    private UserRepository users;
    private SkillRepository skills;
    private CurrentUserService currentUser;
    private ExchangeSessionService service;
    private User organizer;
    private User participant;
    private Skill skill;

    @BeforeEach
    void setUp() {
        sessions = mock(ExchangeSessionRepository.class);
        topics = mock(SessionTopicRepository.class);
        connections = mock(ConnectionRepository.class);
        users = mock(UserRepository.class);
        skills = mock(SkillRepository.class);
        currentUser = mock(CurrentUserService.class);
        organizer = user(1L, true);
        participant = user(2L, true);
        skill = new Skill();
        skill.setSkillId(9L);
        skill.setSkillName("Java");
        when(currentUser.getCurrentUser()).thenReturn(organizer);
        when(users.findById(2L)).thenReturn(Optional.of(participant));
        when(skills.findById(9L)).thenReturn(Optional.of(skill));
        when(connections.findPairForUpdate(1L, 2L)).thenReturn(Optional.of(connection(ConnectionStatus.ACCEPTED)));
        when(sessions.saveAndFlush(any())).thenAnswer(invocation -> {
            ExchangeSession saved = invocation.getArgument(0);
            saved.setSessionId(30L);
            return saved;
        });
        when(sessions.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(topics.save(any())).thenAnswer(invocation -> {
            SessionTopic saved = invocation.getArgument(0);
            if (saved.getTopicId() == null) saved.setTopicId(41L);
            return saved;
        });
        service = new ExchangeSessionService(sessions, topics, connections, users, skills, currentUser,
            mock(ActivityEventService.class));
    }

    @Test
    void createsSessionForAcceptedPairWithAuthenticatedOrganizerAndOptionalTopics() {
        var response = service.create(createRequest(futureDate(), 60,
            List.of(new SessionTopicRequest("Interfaces", 2), new SessionTopicRequest("Collections", null))));

        assertEquals(30L, response.sessionId());
        assertEquals(1L, response.organizer().userId());
        assertEquals(2L, response.participant().userId());
        assertEquals(ExchangeSessionStatus.SCHEDULED, response.status());
        verify(connections).findPairForUpdate(1L, 2L);
        var captured = org.mockito.ArgumentCaptor.forClass(ExchangeSession.class);
        verify(sessions).saveAndFlush(captured.capture());
        assertSame(organizer, captured.getValue().getOrganizer());
        assertEquals(ExchangeSessionStatus.SCHEDULED, captured.getValue().getStatus());
        var topicCaptor = org.mockito.ArgumentCaptor.forClass(SessionTopic.class);
        verify(topics, times(2)).save(topicCaptor.capture());
        assertEquals(List.of(2, 1), topicCaptor.getAllValues().stream().map(SessionTopic::getDisplayOrder).toList());
    }

    @Test
    void rejectsSelfSessionsUnacceptedConnectionsInactiveParticipantsAndUnknownSkills() {
        assertStatus(400, () -> service.create(new ExchangeSessionCreateRequest(1L, 9L, ExchangeType.LEARNING,
            "Session", null, futureDate(), LocalTime.NOON, 60, null, null, null, null)));
        when(connections.findPairForUpdate(1L, 2L)).thenReturn(Optional.empty());
        assertStatus(409, () -> service.create(createRequest(futureDate(), 60, null)));
        when(connections.findPairForUpdate(1L, 2L)).thenReturn(Optional.of(connection(ConnectionStatus.PENDING)));
        assertStatus(409, () -> service.create(createRequest(futureDate(), 60, null)));

        participant.setIsActive(false);
        when(connections.findPairForUpdate(1L, 2L)).thenReturn(Optional.of(connection(ConnectionStatus.ACCEPTED)));
        assertStatus(404, () -> service.create(createRequest(futureDate(), 60, null)));
        participant.setIsActive(true);
        when(skills.findById(99L)).thenReturn(Optional.empty());
        assertStatus(404, () -> service.create(new ExchangeSessionCreateRequest(2L, 99L, ExchangeType.TEACHING,
            "Session", null, futureDate(), LocalTime.NOON, 60, null, null, null, null)));
        verify(sessions, never()).saveAndFlush(any());
    }

    @Test
    void rejectsPastOrMissingScheduleAndUnsupportedDurations() {
        assertStatus(400, () -> service.create(createRequest(LocalDate.now().minusDays(1), 60, null)));
        assertStatus(400, () -> service.create(createRequest(LocalDate.now(), 60, null)));
        assertStatus(400, () -> service.create(createRequest(futureDate(), 31, null)));
        assertStatus(400, () -> service.create(createRequest(futureDate(), null, null)));
    }

    @Test
    void listsOnlyCurrentUsersSessionsWithPeriodStatusAndOrdering() {
        ExchangeSession pastEarly = session(1L, ExchangeSessionStatus.COMPLETED, LocalDate.now().minusDays(3), LocalTime.NOON, 60);
        ExchangeSession pastLate = session(2L, ExchangeSessionStatus.CANCELLED, LocalDate.now().minusDays(1), LocalTime.NOON, 60);
        ExchangeSession futureEarly = session(3L, ExchangeSessionStatus.SCHEDULED, LocalDate.now().plusDays(1), LocalTime.NOON, 60);
        ExchangeSession futureLate = session(4L, ExchangeSessionStatus.SCHEDULED, LocalDate.now().plusDays(3), LocalTime.NOON, 60);
        when(sessions.findAllForUserFiltered(eq(1L), isNull(), isNull(), any(LocalDate.class), any(LocalTime.class)))
            .thenReturn(List.of(futureEarly, futureLate, pastLate, pastEarly));
        when(sessions.findAllForUserFiltered(eq(1L), eq(ExchangeSessionStatus.SCHEDULED), eq("upcoming"),
            any(LocalDate.class), any(LocalTime.class))).thenReturn(List.of(futureEarly, futureLate));
        when(sessions.findAllForUserFiltered(eq(1L), isNull(), eq("past"), any(LocalDate.class), any(LocalTime.class)))
            .thenReturn(List.of(pastLate, pastEarly));

        assertEquals(List.of(3L, 4L, 2L, 1L), service.listMine(null, null).stream()
            .map(ExchangeSessionResponse -> ExchangeSessionResponse.sessionId()).toList());
        assertEquals(List.of(3L, 4L), service.listMine("upcoming", "SCHEDULED").stream()
            .map(response -> response.sessionId()).toList());
        assertEquals(List.of(2L, 1L), service.listMine("past", null).stream()
            .map(response -> response.sessionId()).toList());
        assertStatus(400, () -> service.listMine("tomorrow", null));
        assertStatus(400, () -> service.listMine(null, "unknown"));
        verify(sessions).findAllForUserFiltered(eq(1L), isNull(), isNull(), any(LocalDate.class), any(LocalTime.class));
        verify(sessions).findAllForUserFiltered(eq(1L), eq(ExchangeSessionStatus.SCHEDULED), eq("upcoming"),
            any(LocalDate.class), any(LocalTime.class));
        verify(sessions).findAllForUserFiltered(eq(1L), isNull(), eq("past"), any(LocalDate.class), any(LocalTime.class));
    }

    @Test
    void detailsAndUpdatesAreParticipantScopedAndOrganizerOnly() {
        ExchangeSession owned = session(30L, ExchangeSessionStatus.SCHEDULED, futureDate(), LocalTime.NOON, 60);
        when(sessions.findAccessible(30L, 1L)).thenReturn(Optional.of(owned));
        when(sessions.findAccessible(99L, 1L)).thenReturn(Optional.empty());
        assertEquals(30L, service.get(30L).sessionId());
        assertStatus(404, () -> service.get(99L));
        assertStatus(404, () -> service.update(99L, updateRequest("Updated")));

        when(currentUser.getCurrentUser()).thenReturn(participant);
        when(sessions.findAccessible(30L, 2L)).thenReturn(Optional.of(owned));
        assertStatus(403, () -> service.update(30L, updateRequest("Participant edit")));
        verify(sessions, never()).save(any());
    }

    @Test
    void organizerCanUpdateDetailsButCannotSetStatusOrParticipantsAndScheduleIsRevalidated() {
        ExchangeSession owned = session(30L, ExchangeSessionStatus.SCHEDULED, futureDate(), LocalTime.NOON, 60);
        when(sessions.findAccessible(30L, 1L)).thenReturn(Optional.of(owned));
        var result = service.update(30L, updateRequest("New title"));
        assertEquals("New title", result.title());
        assertEquals(ExchangeSessionStatus.SCHEDULED, result.status());
        assertStatus(400, () -> service.update(30L, new ExchangeSessionUpdateRequest(null, null, null, null,
            LocalDate.now().minusDays(1), null, null, null, null, null)));
        assertStatus(400, () -> service.update(30L, new ExchangeSessionUpdateRequest(null, null, null, null,
            null, null, 31, null, null, null)));

        owned.setStatus(ExchangeSessionStatus.CANCELLED);
        assertStatus(409, () -> service.update(30L, updateRequest("No edit")));
        owned.setStatus(ExchangeSessionStatus.COMPLETED);
        assertStatus(409, () -> service.update(30L, updateRequest("No edit")));
    }

    @Test
    void cancellationAllowsOnlySpecifiedStatusesForEitherParticipant() {
        long id = 50L;
        for (ExchangeSessionStatus status : List.of(ExchangeSessionStatus.SCHEDULED, ExchangeSessionStatus.CONFIRMED,
                ExchangeSessionStatus.IN_PROGRESS, ExchangeSessionStatus.RESCHEDULED)) {
            ExchangeSession candidate = session(id, status, futureDate(), LocalTime.NOON, 60);
            when(sessions.findAccessible(id, 1L)).thenReturn(Optional.of(candidate));
            assertEquals(ExchangeSessionStatus.CANCELLED, service.cancel(id).status());
            id++;
        }
        ExchangeSession completed = session(60L, ExchangeSessionStatus.COMPLETED, futureDate(), LocalTime.NOON, 60);
        when(sessions.findAccessible(60L, 1L)).thenReturn(Optional.of(completed));
        assertStatus(409, () -> service.cancel(60L));
        ExchangeSession alreadyCancelled = session(61L, ExchangeSessionStatus.CANCELLED, futureDate(), LocalTime.NOON, 60);
        when(sessions.findAccessible(61L, 1L)).thenReturn(Optional.of(alreadyCancelled));
        assertStatus(409, () -> service.cancel(61L));

        when(currentUser.getCurrentUser()).thenReturn(participant);
        ExchangeSession participantCancellation = session(62L, ExchangeSessionStatus.CONFIRMED,
            futureDate(), LocalTime.NOON, 60);
        when(sessions.findAccessible(62L, 2L)).thenReturn(Optional.of(participantCancellation));
        assertEquals(ExchangeSessionStatus.CANCELLED, service.cancel(62L).status());
    }

    @Test
    void completionRequiresEligibleStatusAndElapsedEndTimeAndSetsCompletedAt() {
        long id = 70L;
        for (ExchangeSessionStatus status : List.of(ExchangeSessionStatus.SCHEDULED,
                ExchangeSessionStatus.CONFIRMED, ExchangeSessionStatus.IN_PROGRESS)) {
            ExchangeSession oldSession = session(id, status, LocalDate.now().minusDays(1), LocalTime.NOON, 60);
            when(sessions.findAccessible(id, 1L)).thenReturn(Optional.of(oldSession));
            var completed = service.complete(id);
            assertEquals(ExchangeSessionStatus.COMPLETED, completed.status());
            assertNotNull(completed.completedAt());
            id++;
        }

        ExchangeSession futureSession = session(71L, ExchangeSessionStatus.SCHEDULED, futureDate(), LocalTime.NOON, 60);
        when(sessions.findAccessible(71L, 1L)).thenReturn(Optional.of(futureSession));
        assertStatus(400, () -> service.complete(71L));
        ExchangeSession rescheduled = session(72L, ExchangeSessionStatus.RESCHEDULED,
            LocalDate.now().minusDays(1), LocalTime.NOON, 60);
        when(sessions.findAccessible(72L, 1L)).thenReturn(Optional.of(rescheduled));
        assertStatus(409, () -> service.complete(72L));
    }

    @Test
    void topicOperationsAreMembershipScopedOrderedAndPreserveOmittedDisplayOrder() {
        ExchangeSession owned = session(80L, ExchangeSessionStatus.SCHEDULED, futureDate(), LocalTime.NOON, 60);
        when(sessions.findAccessible(80L, 1L)).thenReturn(Optional.of(owned));
        SessionTopic topic = new SessionTopic();
        topic.setTopicId(81L);
        topic.setSession(owned);
        topic.setTopicName("Basics");
        topic.setDisplayOrder(4);
        when(topics.findAllBySession_SessionIdOrderByDisplayOrderAscTopicIdAsc(80L)).thenReturn(List.of(topic));
        when(topics.findByTopicIdAndSession_SessionId(81L, 80L)).thenReturn(Optional.of(topic));

        assertEquals(4, service.listTopics(80L).get(0).displayOrder());
        var added = service.addTopic(80L, new SessionTopicRequest("Practice", null));
        assertEquals(1, added.displayOrder());
        assertEquals(81L, service.updateTopic(80L, 81L, new SessionTopicRequest("Advanced", null)).topicId());
        assertEquals(4, topic.getDisplayOrder());
        service.deleteTopic(80L, 81L);
        verify(topics).delete(topic);
        when(sessions.findAccessible(999L, 1L)).thenReturn(Optional.empty());
        assertStatus(404, () -> service.addTopic(999L, new SessionTopicRequest("No access", null)));
    }

    private ExchangeSessionCreateRequest createRequest(LocalDate date, Integer duration, List<SessionTopicRequest> topics) {
        return new ExchangeSessionCreateRequest(2L, 9L, ExchangeType.LEARNING, "Java session", "Learn Java",
            date, LocalTime.NOON, duration, "Meet", "https://meet.example", "organizer@example.com", topics);
    }

    private ExchangeSessionUpdateRequest updateRequest(String title) {
        return new ExchangeSessionUpdateRequest(null, null, title, null, null, null, null, null, null, null);
    }

    private LocalDate futureDate() { return LocalDate.now().plusDays(2); }

    private ExchangeSession session(Long id, ExchangeSessionStatus status, LocalDate date, LocalTime time, int duration) {
        ExchangeSession session = new ExchangeSession();
        session.setSessionId(id);
        session.setOrganizer(organizer);
        session.setParticipant(participant);
        session.setSkill(skill);
        session.setExchangeType(ExchangeType.LEARNING);
        session.setTitle("Session " + id);
        session.setScheduledDate(date);
        session.setStartTime(time);
        session.setDurationMinutes(duration);
        session.setStatus(status);
        session.setCreatedAt(OffsetDateTime.now());
        session.setUpdatedAt(OffsetDateTime.now());
        return session;
    }

    private Connection connection(ConnectionStatus status) {
        Connection connection = new Connection();
        connection.setStatus(status);
        connection.setSender(organizer);
        connection.setReceiver(participant);
        return connection;
    }

    private User user(Long id, boolean active) {
        User user = new User();
        user.setUserId(id);
        user.setEmail("user" + id + "@example.com");
        user.setUserCode("u" + id);
        user.setFullName("User " + id);
        user.setParticipationType("BOTH");
        user.setIsActive(active);
        return user;
    }

    private void assertStatus(int expected, Runnable action) {
        assertEquals(expected, assertThrows(ResponseStatusException.class, action::run).getStatusCode().value());
    }
}
