package skillvia.dto;

import skillvia.entity.SkillCategory;

public record SkillCategoryResponse(Long categoryId, String categoryName, String description) {
    public static SkillCategoryResponse from(SkillCategory category) {
        return new SkillCategoryResponse(category.getCategoryId(), category.getCategoryName(), category.getDescription());
    }
}
