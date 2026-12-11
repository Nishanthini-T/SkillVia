package skillvia.dto;

import java.time.OffsetDateTime;
import java.util.List;
import skillvia.entity.PracticeTask;

public record PracticeTaskResponse(Long taskId, SessionUserResponse creator, SessionUserResponse assignee,
                                   SessionSkillResponse skill, String title, String description,
                                   String learningObjectives, String difficulty, OffsetDateTime assignedAt,
                                   OffsetDateTime dueAt, String status, OffsetDateTime createdAt,
                                   OffsetDateTime updatedAt, List<TaskResourceResponse> resources) {
    public static PracticeTaskResponse from(PracticeTask task, List<TaskResourceResponse> resources) {
        return new PracticeTaskResponse(task.getTaskId(), SessionUserResponse.from(task.getCreator()),
            SessionUserResponse.from(task.getAssignee()), SessionSkillResponse.from(task.getSkill()),
            task.getTitle(), task.getDescription(), task.getLearningObjectives(),
            task.getDifficulty() == null ? null : task.getDifficulty().name(),
            task.getAssignedAt(), task.getDueAt(), task.getStatus().name(), task.getCreatedAt(),
            task.getUpdatedAt(), resources == null ? List.of() : List.copyOf(resources));
    }
}
