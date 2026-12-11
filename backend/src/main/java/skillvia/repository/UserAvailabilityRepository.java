package skillvia.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import skillvia.entity.UserAvailability;

public interface UserAvailabilityRepository extends JpaRepository<UserAvailability, Long> {
    List<UserAvailability> findAllByUser_UserIdOrderByAvailableDayAscStartTimeAsc(Long userId);
    Optional<UserAvailability> findByAvailabilityIdAndUser_UserId(Long availabilityId, Long userId);
}
