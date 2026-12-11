package skillvia.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record ConnectionRequestCreateRequest(
    @NotNull @Positive Long receiverUserId,
    String requestMessage
) {}
