package skillvia.repository;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import skillvia.entity.Skill;

public interface SkillRepository extends JpaRepository<Skill, Long> {
    List<Skill> findAllByOrderBySkillNameAsc();
    List<Skill> findAllByCategory_CategoryIdOrderBySkillNameAsc(Long categoryId);
}
