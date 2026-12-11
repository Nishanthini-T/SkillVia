package skillvia.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import skillvia.entity.TaskSubmission;

public interface TaskSubmissionRepository extends JpaRepository<TaskSubmission, Long> {
    Optional<TaskSubmission> findFirstByTask_TaskIdAndUser_UserIdOrderByAttemptNumberDesc(Long taskId, Long userId);

    @EntityGraph(attributePaths = {"user", "reviewer"})
    List<TaskSubmission> findAllByTask_TaskIdOrderByAttemptNumberAsc(Long taskId);

    @EntityGraph(attributePaths = {"user", "reviewer"})
    @Query("select s from TaskSubmission s where s.submissionId = :submissionId and s.task.taskId = :taskId")
    Optional<TaskSubmission> findScoped(@Param("submissionId") Long submissionId, @Param("taskId") Long taskId);
}
