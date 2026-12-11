package skillvia.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import skillvia.entity.TaskReviewDecision;

public record TaskReviewRequest(
    @NotNull TaskReviewDecision decision,
    @Size(max = 5000) String reviewComments,
    @DecimalMin("0.00") @DecimalMax("100.00") BigDecimal score
) {}
