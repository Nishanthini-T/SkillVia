package skillvia.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import skillvia.entity.TaskDifficulty;

public record PracticeTaskUpdateRequest(
    @NotBlank @Size(max = 150) String title,
    String description,
    String learningObjectives,
    TaskDifficulty difficulty,
    OffsetDateTime dueAt
) {}
