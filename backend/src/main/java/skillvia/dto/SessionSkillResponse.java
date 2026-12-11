package skillvia.dto;

import skillvia.entity.Skill;

public record SessionSkillResponse(Long skillId, String skillName) {
    public static SessionSkillResponse from(Skill skill) {
        return new SessionSkillResponse(skill.getSkillId(), skill.getSkillName());
    }
}
