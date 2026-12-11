package skillvia.dto;

import java.time.OffsetDateTime;
import skillvia.entity.ActivityEvent;

public record ActivityEventResponse(Long activityId, String eventType, String entityType,
                                    Long entityId, String description, SessionUserResponse actor,
                                    OffsetDateTime createdAt) {
    public static ActivityEventResponse from(ActivityEvent event) {
        return new ActivityEventResponse(event.getActivityId(), event.getEventType(), event.getEntityType(),
            event.getEntityId(), event.getDescription(),
            event.getActor() == null ? null : SessionUserResponse.from(event.getActor()), event.getCreatedAt());
    }
}
