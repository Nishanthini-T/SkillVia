package skillvia.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Entity
@Table(name = "feedback")
public class Feedback {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "feedback_id")
    private Long feedbackId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "session_id", nullable = false)
    private ExchangeSession session;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reviewer_id", nullable = false)
    private User reviewer;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reviewee_id", nullable = false)
    private User reviewee;

    @Column(name = "knowledge_rating", nullable = false)
    private Integer knowledgeRating;

    @Column(name = "communication_rating", nullable = false)
    private Integer communicationRating;

    @Column(name = "experience_rating", nullable = false)
    private Integer experienceRating;

    @Column(name = "punctuality_rating", nullable = false)
    private Integer punctualityRating;

    @Column(name = "cooperation_rating", nullable = false)
    private Integer cooperationRating;

    @Column(name = "overall_rating", precision = 2, scale = 1, insertable = false, updatable = false)
    private BigDecimal overallRating;

    @Column(name = "comments", columnDefinition = "text")
    private String comments;

    @Column(name = "created_at")
    private OffsetDateTime createdAt;

    public Long getFeedbackId() { return feedbackId; }
    public void setFeedbackId(Long feedbackId) { this.feedbackId = feedbackId; }
    public ExchangeSession getSession() { return session; }
    public void setSession(ExchangeSession session) { this.session = session; }
    public User getReviewer() { return reviewer; }
    public void setReviewer(User reviewer) { this.reviewer = reviewer; }
    public User getReviewee() { return reviewee; }
    public void setReviewee(User reviewee) { this.reviewee = reviewee; }
    public Integer getKnowledgeRating() { return knowledgeRating; }
    public void setKnowledgeRating(Integer knowledgeRating) { this.knowledgeRating = knowledgeRating; }
    public Integer getCommunicationRating() { return communicationRating; }
    public void setCommunicationRating(Integer communicationRating) { this.communicationRating = communicationRating; }
    public Integer getExperienceRating() { return experienceRating; }
    public void setExperienceRating(Integer experienceRating) { this.experienceRating = experienceRating; }
    public Integer getPunctualityRating() { return punctualityRating; }
    public void setPunctualityRating(Integer punctualityRating) { this.punctualityRating = punctualityRating; }
    public Integer getCooperationRating() { return cooperationRating; }
    public void setCooperationRating(Integer cooperationRating) { this.cooperationRating = cooperationRating; }
    public BigDecimal getOverallRating() { return overallRating; }
    public void setOverallRating(BigDecimal overallRating) { this.overallRating = overallRating; }
    public String getComments() { return comments; }
    public void setComments(String comments) { this.comments = comments; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }
}
