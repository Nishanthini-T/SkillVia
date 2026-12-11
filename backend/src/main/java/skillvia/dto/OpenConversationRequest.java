package skillvia.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record OpenConversationRequest(
    @NotNull(message = "Other user ID is required") @Positive(message = "Other user ID must be positive") Long otherUserId
) {}
