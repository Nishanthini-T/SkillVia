package skillvia.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import skillvia.entity.SkillType;
import skillvia.entity.UserSkill;

public interface UserSkillRepository extends JpaRepository<UserSkill, Long> {
    List<UserSkill> findAllByUser_UserIdOrderByCreatedAtAsc(Long userId);
    boolean existsByUser_UserIdAndSkill_SkillIdAndSkillType(Long userId, Long skillId, SkillType skillType);
    long countByUser_UserIdAndSkillType(Long userId, SkillType skillType);
    Optional<UserSkill> findByUserSkillIdAndUser_UserId(Long userSkillId, Long userId);
}
