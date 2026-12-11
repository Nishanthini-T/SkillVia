package skillvia.controller;

import java.util.List;
import jakarta.validation.constraints.Positive;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import skillvia.dto.SkillCategoryResponse;
import skillvia.dto.SkillResponse;
import skillvia.service.SkillCatalogService;

@Validated
@RestController
@RequestMapping("/api/skills")
public class SkillController {
    private final SkillCatalogService skillCatalogService;

    public SkillController(SkillCatalogService skillCatalogService) {
        this.skillCatalogService = skillCatalogService;
    }

    @GetMapping("/categories")
    public List<SkillCategoryResponse> getCategories() {
        return skillCatalogService.getCategories();
    }

    @GetMapping
    public List<SkillResponse> getSkills(@RequestParam(required = false) @Positive Long categoryId) {
        return skillCatalogService.getSkills(categoryId);
    }

    @GetMapping("/{skillId}")
    public SkillResponse getSkill(@PathVariable @Positive Long skillId) {
        return skillCatalogService.getSkill(skillId);
    }
}
