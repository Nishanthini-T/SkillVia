package skillvia.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import skillvia.entity.ProfileLinkType;

public record ProfileLinkRequest(
    @NotNull(message = "Link type is required") ProfileLinkType linkType,
    @NotBlank(message = "Link URL is required")
    @Size(max = 2048, message = "Link URL must be at most 2048 characters")
    @Pattern(regexp = "https?://\\S+", message = "Link URL must use HTTP or HTTPS") String url
) {}
