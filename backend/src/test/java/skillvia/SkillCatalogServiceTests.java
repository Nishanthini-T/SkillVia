package skillvia;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import skillvia.entity.Skill;
import skillvia.entity.SkillCategory;
import skillvia.repository.SkillCategoryRepository;
import skillvia.repository.SkillRepository;
import skillvia.service.SkillCatalogService;

class SkillCatalogServiceTests {
    private SkillCategoryRepository categories;
    private SkillRepository skills;
    private SkillCatalogService service;
    private SkillCategory category;

    @BeforeEach
    void setUp() {
        categories = mock(SkillCategoryRepository.class);
        skills = mock(SkillRepository.class);
        category = new SkillCategory();
        category.setCategoryId(4L);
        category.setCategoryName("Programming");
        service = new SkillCatalogService(categories, skills);
    }

    @Test
    void listsCategoriesAndSkillsAndFiltersByCategory() {
        when(categories.findAllByOrderByCategoryNameAsc()).thenReturn(List.of(category));
        Skill skill = skill(9L, "Java");
        when(skills.findAllByOrderBySkillNameAsc()).thenReturn(List.of(skill));
        when(skills.findAllByCategory_CategoryIdOrderBySkillNameAsc(4L)).thenReturn(List.of(skill));

        assertEquals("Programming", service.getCategories().get(0).categoryName());
        assertEquals("Java", service.getSkills(null).get(0).skillName());
        assertEquals(4L, service.getSkills(4L).get(0).categoryId());
        verify(skills).findAllByCategory_CategoryIdOrderBySkillNameAsc(4L);
    }

    @Test
    void getsSkillDetailsAndReturnsNotFoundForUnknownSkill() {
        when(skills.findById(9L)).thenReturn(Optional.of(skill(9L, "Java")));
        assertEquals("Java", service.getSkill(9L).skillName());
        when(skills.findById(99L)).thenReturn(Optional.empty());
        assertEquals(404, assertThrows(ResponseStatusException.class, () -> service.getSkill(99L))
            .getStatusCode().value());
    }

    private Skill skill(Long id, String name) {
        Skill skill = new Skill();
        skill.setSkillId(id);
        skill.setSkillName(name);
        skill.setCategory(category);
        return skill;
    }
}
