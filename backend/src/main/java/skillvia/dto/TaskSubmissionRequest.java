package skillvia.dto;

import jakarta.validation.constraints.Size;

public record TaskSubmissionRequest(
    @Size(max = 50000, message = "Submission text must be at most 50000 characters")
    String submissionText,
    @Size(max = 2048, message = "Work URL must be at most 2048 characters")
    String workUrl,
    @Size(max = 2048, message = "GitHub URL must be at most 2048 characters")
    String githubUrl,
    @Size(max = 2048, message = "Demo URL must be at most 2048 characters")
    String demoUrl,
    @Size(max = 5000, message = "Additional comments must be at most 5000 characters")
    String additionalComments
) {
    public TaskSubmissionRequest {
        submissionText = trimToNull(submissionText);
        workUrl = trimToNull(workUrl);
        githubUrl = trimToNull(githubUrl);
        demoUrl = trimToNull(demoUrl);
        additionalComments = trimToNull(additionalComments);
    }

    private static String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
