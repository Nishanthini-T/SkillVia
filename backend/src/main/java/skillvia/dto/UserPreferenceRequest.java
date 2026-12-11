package skillvia.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import skillvia.entity.LearningMode;

public record UserPreferenceRequest(
    LearningMode learningMode,
    @Min(value = 30, message = "Session duration must be 30, 45, 60, or 90 minutes")
    @Max(value = 90, message = "Session duration must be 30, 45, 60, or 90 minutes")
    Integer sessionDuration,
    @Size(max = 50, message = "Communication platform must be at most 50 characters")
    String communicationPlatform
) {}
