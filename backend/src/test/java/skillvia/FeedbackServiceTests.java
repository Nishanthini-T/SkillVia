package skillvia;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import jakarta.persistence.EntityManager;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.web.server.ResponseStatusException;
import skillvia.dto.FeedbackRequest;
import skillvia.entity.ExchangeSession;
import skillvia.entity.ExchangeSessionStatus;
import skillvia.entity.Feedback;
import skillvia.entity.User;
import skillvia.repository.ExchangeSessionRepository;
import skillvia.repository.FeedbackRepository;
import skillvia.service.CurrentUserService;
import skillvia.service.FeedbackService;

class FeedbackServiceTests {
    private FeedbackRepository feedbacks;
    private ExchangeSessionRepository sessions;
    private CurrentUserService currentUser;
    private EntityManager entityManager;
    private FeedbackService service;
    private User alice;
    private User bob;
    private ExchangeSession session;

    @BeforeEach
    void setUp() {
        feedbacks = mock(FeedbackRepository.class);
        sessions = mock(ExchangeSessionRepository.class);
        currentUser = mock(CurrentUserService.class);
        entityManager = mock(EntityManager.class);
        alice = user(1L, "Alice");
        bob = user(2L, "Bob");
        session = new ExchangeSession();
        session.setSessionId(10L);
        session.setOrganizer(alice);
        session.setParticipant(bob);
        session.setStatus(ExchangeSessionStatus.COMPLETED);
        when(currentUser.getCurrentUser()).thenReturn(alice);
        when(sessions.findAccessible(10L, 1L)).thenReturn(Optional.of(session));
        when(feedbacks.saveAndFlush(any(Feedback.class))).thenAnswer(invocation -> {
            Feedback saved = invocation.getArgument(0);
            saved.setFeedbackId(20L);
            saved.setOverallRating(new BigDecimal("4.6"));
            return saved;
        });
        service = new FeedbackService(feedbacks, sessions, currentUser, entityManager);
    }

    @Test
    void completedSessionFeedbackUsesCurrentUserAndOtherParticipantAndReturnsGeneratedOverall() {
        var response = service.submit(10L, request());
        assertEquals(20L, response.feedbackId());
        assertEquals(1L, response.reviewer().userId());
        assertEquals(2L, response.reviewee().userId());
        assertEquals(new BigDecimal("4.6"), response.overallRating());
        var saved = org.mockito.ArgumentCaptor.forClass(Feedback.class);
        verify(feedbacks).saveAndFlush(saved.capture());
        assertSame(alice, saved.getValue().getReviewer());
        assertSame(bob, saved.getValue().getReviewee());
        assertEquals(5, saved.getValue().getCooperationRating());
        verify(entityManager).refresh(saved.getValue());
    }

    @Test
    void rejectsNonCompletedSessionAndNonParticipant() {
        session.setStatus(ExchangeSessionStatus.SCHEDULED);
        assertEquals(HttpStatus.CONFLICT, status(() -> service.submit(10L, request())));
        session.setStatus(ExchangeSessionStatus.COMPLETED);
        when(sessions.findAccessible(99L, 1L)).thenReturn(Optional.empty());
        assertEquals(HttpStatus.NOT_FOUND, status(() -> service.submit(99L, request())));
        verify(feedbacks, never()).saveAndFlush(any());
    }

    @Test
    void rejectsSelfReviewAndDuplicateReview() {
        session.setParticipant(alice);
        assertEquals(HttpStatus.BAD_REQUEST, status(() -> service.submit(10L, request())));
        session.setParticipant(bob);
        when(feedbacks.existsBySession_SessionIdAndReviewer_UserId(10L, 1L)).thenReturn(true);
        assertEquals(HttpStatus.CONFLICT, status(() -> service.submit(10L, request())));
        verify(feedbacks, never()).saveAndFlush(any());
    }

    @Test
    void databaseUniqueConstraintRaceMapsToConflict() {
        when(feedbacks.saveAndFlush(any(Feedback.class))).thenThrow(new DataIntegrityViolationException("unique"));
        assertEquals(HttpStatus.CONFLICT, status(() -> service.submit(10L, request())));
    }

    @Test
    void givenAndReceivedQueriesAreScopedToAuthenticatedUserAndSortedNewestFirst() {
        service.given();
        service.received();
        verify(feedbacks).findAllByReviewer_UserIdOrderByCreatedAtDescFeedbackIdDesc(1L);
        verify(feedbacks).findAllByReviewee_UserIdOrderByCreatedAtDescFeedbackIdDesc(1L);
    }

    @Test
    void ratingsAreValidatedBetweenOneAndFive() {
        var validator = jakarta.validation.Validation.buildDefaultValidatorFactory().getValidator();
        assertFalse(validator.validate(request()).size() > 0);
        assertFalse(validator.validate(new FeedbackRequest(0, 2, 3, 4, 5, null)).isEmpty());
        assertFalse(validator.validate(new FeedbackRequest(1, 2, 3, 4, 6, null)).isEmpty());
    }

    private FeedbackRequest request() { return new FeedbackRequest(1, 2, 3, 4, 5, "Clear feedback"); }

    private static HttpStatusCode status(Runnable call) {
        return assertThrows(ResponseStatusException.class, call::run).getStatusCode();
    }

    private static User user(Long id, String name) {
        User user = new User();
        user.setUserId(id);
        user.setFullName(name);
        user.setUserCode("u" + id);
        return user;
    }
}
