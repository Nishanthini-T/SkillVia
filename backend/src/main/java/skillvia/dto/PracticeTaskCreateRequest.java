package skillvia.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;
import skillvia.entity.TaskDifficulty;

public record PracticeTaskCreateRequest(
    @NotNull @Positive Long assigneeId,
    @NotNull @Positive Long skillId,
    @NotBlank @Size(max = 150) String title,
    String description,
    String learningObjectives,
    TaskDifficulty difficulty,
    OffsetDateTime dueAt,
    List<@Valid TaskResourceRequest> resources
) {}
