package skillvia.dto;

import java.time.OffsetDateTime;
import skillvia.entity.Skill;

public record SkillResponse(Long skillId, Long categoryId, String categoryName, String skillName,
                            String description, OffsetDateTime createdAt) {
    public static SkillResponse from(Skill skill) {
        return new SkillResponse(skill.getSkillId(), skill.getCategory().getCategoryId(),
            skill.getCategory().getCategoryName(), skill.getSkillName(), skill.getDescription(), skill.getCreatedAt());
    }
}
