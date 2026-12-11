package skillvia.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import skillvia.entity.ProficiencyLevel;
import skillvia.entity.SkillType;

public record UserSkillCreateRequest(
    @NotNull(message = "Skill ID is required") @Positive(message = "Skill ID must be positive") Long skillId,
    @NotNull(message = "Skill type is required") SkillType skillType,
    @NotNull(message = "Proficiency level is required") ProficiencyLevel proficiencyLevel,
    @Size(max = 5000, message = "Description must be at most 5000 characters") String description,
    @Min(value = 0, message = "Progress must be between 0 and 100")
    @Max(value = 100, message = "Progress must be between 0 and 100") Integer progressPercentage
) {}
