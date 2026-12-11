package skillvia.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import skillvia.entity.SkillCategory;

public interface SkillCategoryRepository extends JpaRepository<SkillCategory, Long> {
    List<SkillCategory> findAllByOrderByCategoryNameAsc();
}
