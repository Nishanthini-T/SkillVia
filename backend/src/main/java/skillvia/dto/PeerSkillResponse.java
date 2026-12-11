package skillvia.dto;

import skillvia.entity.ProficiencyLevel;
import skillvia.entity.UserSkill;

public record PeerSkillResponse(Long skillId, String skillName, String categoryName,
                                ProficiencyLevel proficiencyLevel, String description) {
    public static PeerSkillResponse from(UserSkill userSkill) {
        var skill = userSkill.getSkill();
        return new PeerSkillResponse(skill.getSkillId(), skill.getSkillName(),
            skill.getCategory().getCategoryName(), userSkill.getProficiencyLevel(), userSkill.getDescription());
    }
}
