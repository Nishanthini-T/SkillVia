package skillvia.dto;

import java.time.OffsetDateTime;
import skillvia.entity.ProficiencyLevel;
import skillvia.entity.SkillType;
import skillvia.entity.UserSkill;

public record UserSkillResponse(Long userSkillId, Long skillId, String skillName, Long categoryId,
                                String categoryName, SkillType skillType, ProficiencyLevel proficiencyLevel,
                                String description, Integer progressPercentage, OffsetDateTime createdAt) {
    public static UserSkillResponse from(UserSkill userSkill) {
        var skill = userSkill.getSkill();
        var category = skill.getCategory();
        return new UserSkillResponse(userSkill.getUserSkillId(), skill.getSkillId(), skill.getSkillName(),
            category.getCategoryId(), category.getCategoryName(), userSkill.getSkillType(),
            userSkill.getProficiencyLevel(), userSkill.getDescription(), userSkill.getProgressPercentage(),
            userSkill.getCreatedAt());
    }
}
