package skillvia.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import skillvia.entity.ActivityEvent;

public interface ActivityEventRepository extends JpaRepository<ActivityEvent, Long> {
    @EntityGraph(attributePaths = "actor")
    Page<ActivityEvent> findAllByUser_UserId(Long userId, Pageable pageable);
}
