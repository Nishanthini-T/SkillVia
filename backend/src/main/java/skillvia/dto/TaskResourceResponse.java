package skillvia.dto;

import java.time.OffsetDateTime;
import skillvia.entity.TaskResource;

public record TaskResourceResponse(Long resourceId, Long taskId, String resourceTitle, String resourceUrl,
                                   String resourceType, OffsetDateTime createdAt) {
    public static TaskResourceResponse from(TaskResource resource) {
        return new TaskResourceResponse(resource.getResourceId(), resource.getTask().getTaskId(),
            resource.getResourceTitle(), resource.getResourceUrl(), resource.getResourceType(), resource.getCreatedAt());
    }
}
