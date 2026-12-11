package skillvia.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SendMessageRequest(
    @NotBlank(message = "Message cannot be empty")
    @Size(max = 5000, message = "Message must be at most 5000 characters")
    String messageText
) {}
