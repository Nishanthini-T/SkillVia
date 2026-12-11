package skillvia.service;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import skillvia.dto.SkillCategoryResponse;
import skillvia.dto.SkillResponse;
import skillvia.repository.SkillCategoryRepository;
import skillvia.repository.SkillRepository;

@Service
public class SkillCatalogService {
    private final SkillCategoryRepository categoryRepository;
    private final SkillRepository skillRepository;

    public SkillCatalogService(SkillCategoryRepository categoryRepository, SkillRepository skillRepository) {
        this.categoryRepository = categoryRepository;
        this.skillRepository = skillRepository;
    }

    @Transactional(readOnly = true)
    public List<SkillCategoryResponse> getCategories() {
        return categoryRepository.findAllByOrderByCategoryNameAsc().stream()
            .map(SkillCategoryResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public List<SkillResponse> getSkills(Long categoryId) {
        var skills = categoryId == null
            ? skillRepository.findAllByOrderBySkillNameAsc()
            : skillRepository.findAllByCategory_CategoryIdOrderBySkillNameAsc(categoryId);
        return skills.stream().map(SkillResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public SkillResponse getSkill(Long skillId) {
        return skillRepository.findById(skillId).map(SkillResponse::from)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Skill not found"));
    }
}
