package skillvia.service;

import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import jakarta.persistence.EntityManager;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import skillvia.dto.FeedbackRequest;
import skillvia.dto.FeedbackResponse;
import skillvia.dto.FeedbackStatisticsResponse;
import skillvia.dto.PageResponse;
import skillvia.entity.ExchangeSession;
import skillvia.entity.ExchangeSessionStatus;
import skillvia.entity.Feedback;
import skillvia.entity.User;
import skillvia.repository.ExchangeSessionRepository;
import skillvia.repository.FeedbackRepository;

@Service
public class FeedbackService {
    private final FeedbackRepository feedbackRepository;
    private final ExchangeSessionRepository sessionRepository;
    private final CurrentUserService currentUserService;
    private final EntityManager entityManager;

    public FeedbackService(FeedbackRepository feedbackRepository, ExchangeSessionRepository sessionRepository,
                           CurrentUserService currentUserService, EntityManager entityManager) {
        this.feedbackRepository = feedbackRepository;
        this.sessionRepository = sessionRepository;
        this.currentUserService = currentUserService;
        this.entityManager = entityManager;
    }

    @Transactional
    public FeedbackResponse submit(Long sessionId, FeedbackRequest request) {
        User reviewer = currentUserService.getCurrentUser();
        ExchangeSession session = sessionRepository.findAccessible(sessionId, reviewer.getUserId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));
        if (session.getStatus() != ExchangeSessionStatus.COMPLETED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Feedback is available only for completed sessions");
        }
        User reviewee;
        if (session.getOrganizer().getUserId().equals(reviewer.getUserId())) {
            reviewee = session.getParticipant();
        } else if (session.getParticipant().getUserId().equals(reviewer.getUserId())) {
            reviewee = session.getOrganizer();
        } else {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found");
        }
        if (reviewer.getUserId().equals(reviewee.getUserId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot review yourself");
        }
        if (feedbackRepository.existsBySession_SessionIdAndReviewer_UserId(sessionId, reviewer.getUserId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Feedback has already been submitted for this session");
        }

        Feedback feedback = new Feedback();
        feedback.setSession(session);
        feedback.setReviewer(reviewer);
        feedback.setReviewee(reviewee);
        feedback.setKnowledgeRating(request.knowledgeRating());
        feedback.setCommunicationRating(request.communicationRating());
        feedback.setExperienceRating(request.experienceRating());
        feedback.setPunctualityRating(request.punctualityRating());
        feedback.setCooperationRating(request.cooperationRating());
        feedback.setComments(request.comments());
        feedback.setCreatedAt(OffsetDateTime.now());
        try {
            Feedback saved = feedbackRepository.saveAndFlush(feedback);
            entityManager.refresh(saved);
            return FeedbackResponse.from(saved);
        } catch (DataIntegrityViolationException exception) {
            // The unique (session_id, reviewer_id) constraint protects against simultaneous submissions.
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Feedback has already been submitted for this session");
        }
    }

    @Transactional(readOnly = true)
    public List<FeedbackResponse> given() {
        Long userId = currentUserService.getCurrentUser().getUserId();
        return feedbackRepository.findAllByReviewer_UserIdOrderByCreatedAtDescFeedbackIdDesc(userId).stream()
            .map(FeedbackResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<FeedbackResponse> givenPage(Integer rating, String skill, Integer days, String search, Pageable pageable) {
        validateRating(rating);
        OffsetDateTime since = validateAndSince(days);
        Page<Feedback> page = feedbackRepository.findGivenPage(currentUserService.getCurrentUser().getUserId(),
            rating, cleanSearch(skill), since, cleanSearch(search), pageable);
        return PageResponse.from(page, page.getContent().stream().map(FeedbackResponse::from).toList());
    }

    @Transactional(readOnly = true)
    public List<FeedbackResponse> received() {
        Long userId = currentUserService.getCurrentUser().getUserId();
        return feedbackRepository.findAllByReviewee_UserIdOrderByCreatedAtDescFeedbackIdDesc(userId).stream()
            .map(FeedbackResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<FeedbackResponse> receivedPage(Integer rating, String skill, Integer days, String search, Pageable pageable) {
        validateRating(rating);
        OffsetDateTime since = validateAndSince(days);
        Page<Feedback> page = feedbackRepository.findReceivedPage(currentUserService.getCurrentUser().getUserId(),
            rating, cleanSearch(skill), since, cleanSearch(search), pageable);
        return PageResponse.from(page, page.getContent().stream().map(FeedbackResponse::from).toList());
    }

    @Transactional(readOnly = true)
    public FeedbackStatisticsResponse statistics() {
        Long userId = currentUserService.getCurrentUser().getUserId();
        Object[] aggregate = feedbackRepository.aggregateReceivedRatings(userId).get(0);
        long receivedCount = ((Number) aggregate[0]).longValue();
        java.math.BigDecimal average = aggregate[1] == null ? null : new java.math.BigDecimal(aggregate[1].toString());
        List<FeedbackStatisticsResponse.RatingCount> buckets = feedbackRepository.receivedRatingBuckets(userId)
            .stream().map(row -> new FeedbackStatisticsResponse.RatingCount(
                ((Number) row[0]).intValue(), ((Number) row[1]).longValue())).toList();
        return new FeedbackStatisticsResponse(feedbackRepository.countGivenByReviewer(userId), receivedCount,
            average, feedbackRepository.reviewedSessionIds(userId), feedbackRepository.givenSkillNames(userId),
            feedbackRepository.receivedSkillNames(userId), buckets);
    }

    private void validateRating(Integer rating) {
        if (rating != null && (rating < 1 || rating > 5)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Rating must be between 1 and 5");
        }
    }

    private OffsetDateTime validateAndSince(Integer days) {
        if (days == null) return OffsetDateTime.parse("0001-01-01T00:00:00Z");
        if (days < 1 || days > 365) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Days must be between 1 and 365");
        }
        return OffsetDateTime.now().minusDays(days);
    }

    private String cleanSearch(String value) { return value == null || value.isBlank() ? null : value.trim(); }
}
