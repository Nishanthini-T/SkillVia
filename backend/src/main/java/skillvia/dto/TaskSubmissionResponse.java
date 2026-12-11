package skillvia.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import skillvia.entity.TaskSubmission;

public record TaskSubmissionResponse(Long submissionId, Long taskId, SessionUserResponse user,
                                     Integer attemptNumber, String submissionText, String workUrl,
                                     String githubUrl, String demoUrl, String additionalComments,
                                     String status, OffsetDateTime submittedAt, SessionUserResponse reviewer,
                                     String reviewComments, BigDecimal score, OffsetDateTime reviewedAt) {
    public static TaskSubmissionResponse from(TaskSubmission submission) {
        return new TaskSubmissionResponse(submission.getSubmissionId(), submission.getTask().getTaskId(),
            SessionUserResponse.from(submission.getUser()), submission.getAttemptNumber(),
            submission.getSubmissionText(), submission.getWorkUrl(), submission.getGithubUrl(),
            submission.getDemoUrl(), submission.getAdditionalComments(), submission.getStatus().name(),
            submission.getSubmittedAt(), submission.getReviewer() == null ? null : SessionUserResponse.from(submission.getReviewer()),
            submission.getReviewComments(), submission.getScore(), submission.getReviewedAt());
    }
}
