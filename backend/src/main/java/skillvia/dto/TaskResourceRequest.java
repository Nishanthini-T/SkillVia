package skillvia.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record TaskResourceRequest(
    @Size(max = 150, message = "Resource title must be at most 150 characters") String resourceTitle,
    @NotBlank(message = "Resource URL is required") @Size(max = 2048, message = "Resource URL must be at most 2048 characters") String resourceUrl,
    @Size(max = 30, message = "Resource type must be at most 30 characters") String resourceType
) {}
