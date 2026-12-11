package skillvia.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record SessionTopicRequest(
    @NotBlank(message = "Topic name is required") @Size(max = 150, message = "Topic name must be at most 150 characters")
    String topicName,
    @Positive(message = "Display order must be positive") Integer displayOrder
) {}
