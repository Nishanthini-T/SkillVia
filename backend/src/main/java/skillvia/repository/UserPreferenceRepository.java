package skillvia.repository;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import skillvia.entity.UserPreference;

public interface UserPreferenceRepository extends JpaRepository<UserPreference, Long> {
    Optional<UserPreference> findByUser_UserId(Long userId);
}
