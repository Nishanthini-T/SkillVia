package skillvia.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record FeedbackRequest(
    @NotNull @Min(1) @Max(5) Integer knowledgeRating,
    @NotNull @Min(1) @Max(5) Integer communicationRating,
    @NotNull @Min(1) @Max(5) Integer experienceRating,
    @NotNull @Min(1) @Max(5) Integer punctualityRating,
    @NotNull @Min(1) @Max(5) Integer cooperationRating,
    @Size(max = 5000) String comments
) {}
