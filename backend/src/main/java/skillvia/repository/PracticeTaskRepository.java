package skillvia.repository;

import java.util.List;
import java.util.Optional;
import java.util.Collection;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import skillvia.entity.PracticeTask;
import skillvia.entity.PracticeTaskStatus;
import skillvia.entity.TaskDifficulty;

public interface PracticeTaskRepository extends JpaRepository<PracticeTask, Long> {
    long countByAssignee_UserIdAndStatusIn(Long userId, Collection<PracticeTaskStatus> statuses);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from PracticeTask t where t.taskId = :taskId")
    Optional<PracticeTask> findByIdForUpdate(@Param("taskId") Long taskId);

    @EntityGraph(attributePaths = {"creator", "assignee", "skill"})
    @Query("select t from PracticeTask t where t.taskId = :taskId")
    Optional<PracticeTask> findDetailedById(@Param("taskId") Long taskId);

    @EntityGraph(attributePaths = {"creator", "assignee", "skill"})
    @Query("select t from PracticeTask t where "
        + "((:role = 'created' and t.creator.userId = :userId) or (:role = 'assigned' and t.assignee.userId = :userId)) "
        + "and (:status is null or t.status = :status) and (:difficulty is null or t.difficulty = :difficulty) "
        + "and (:search is null or lower(t.title) like lower(concat('%', cast(:search as string), '%')) "
        + "or lower(t.skill.skillName) like lower(concat('%', cast(:search as string), '%')))" )
    Page<PracticeTask> findPageForUser(@Param("userId") Long userId, @Param("role") String role,
                                       @Param("status") PracticeTaskStatus status,
                                       @Param("difficulty") TaskDifficulty difficulty,
                                       @Param("search") String search, Pageable pageable);
}

