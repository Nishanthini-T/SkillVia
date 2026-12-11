package skillvia.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import skillvia.entity.Feedback;

public record FeedbackResponse(Long feedbackId, Long sessionId, SessionUserResponse reviewer,
                              SessionUserResponse reviewee, Integer knowledgeRating,
                              Integer communicationRating, Integer experienceRating,
                              Integer punctualityRating, Integer cooperationRating,
                              BigDecimal overallRating, String comments, OffsetDateTime createdAt) {
    public static FeedbackResponse from(Feedback feedback) {
        return new FeedbackResponse(feedback.getFeedbackId(), feedback.getSession().getSessionId(),
            SessionUserResponse.from(feedback.getReviewer()), SessionUserResponse.from(feedback.getReviewee()),
            feedback.getKnowledgeRating(), feedback.getCommunicationRating(), feedback.getExperienceRating(),
            feedback.getPunctualityRating(), feedback.getCooperationRating(), feedback.getOverallRating(),
            feedback.getComments(), feedback.getCreatedAt());
    }
}
