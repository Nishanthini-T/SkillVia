package skillvia.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import skillvia.entity.TaskResource;

public interface TaskResourceRepository extends JpaRepository<TaskResource, Long> {
    List<TaskResource> findAllByTask_TaskIdOrderByResourceIdAsc(Long taskId);
    List<TaskResource> findAllByTask_TaskIdInOrderByTask_TaskIdAscResourceIdAsc(Collection<Long> taskIds);
    Optional<TaskResource> findByResourceIdAndTask_TaskId(Long resourceId, Long taskId);
}
