package skillvia.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import skillvia.entity.ProficiencyLevel;

public record UserSkillUpdateRequest(
    ProficiencyLevel proficiencyLevel,
    @Size(max = 5000, message = "Description must be at most 5000 characters") String description,
    @Min(value = 0, message = "Progress must be between 0 and 100")
    @Max(value = 100, message = "Progress must be between 0 and 100") Integer progressPercentage
) {
    @AssertTrue(message = "At least one field must be provided")
    public boolean hasUpdate() {
        return proficiencyLevel != null || description != null || progressPercentage != null;
    }
}
