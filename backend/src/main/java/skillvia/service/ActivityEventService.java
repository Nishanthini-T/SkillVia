package skillvia.service;

import java.time.OffsetDateTime;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import skillvia.dto.ActivityEventPageResponse;
import skillvia.dto.ActivityEventResponse;
import skillvia.entity.ActivityEvent;
import skillvia.entity.User;
import skillvia.repository.ActivityEventRepository;
import skillvia.repository.UserRepository;

/** Internal event writer. Callers supply recipients from the business operation; no public event API exists. */
@Service
public class ActivityEventService {
    public static final String CONNECTION_REQUEST_SENT = "CONNECTION_REQUEST_SENT";
    public static final String CONNECTION_REQUEST_ACCEPTED = "CONNECTION_REQUEST_ACCEPTED";
    public static final String CONNECTION_REQUEST_DECLINED = "CONNECTION_REQUEST_DECLINED";
    public static final String CONNECTION_REMOVED = "CONNECTION_REMOVED";
    public static final String EXCHANGE_SESSION_CREATED = "EXCHANGE_SESSION_CREATED";
    public static final String EXCHANGE_SESSION_CANCELLED = "EXCHANGE_SESSION_CANCELLED";
    public static final String EXCHANGE_SESSION_COMPLETED = "EXCHANGE_SESSION_COMPLETED";
    public static final String NEW_MESSAGE_RECEIVED = "NEW_MESSAGE_RECEIVED";
    public static final String PRACTICE_TASK_ASSIGNED = "PRACTICE_TASK_ASSIGNED";
    public static final String TASK_SUBMISSION_RECEIVED = "TASK_SUBMISSION_RECEIVED";
    public static final String TASK_REVISION_REQUESTED = "TASK_REVISION_REQUESTED";
    public static final String TASK_SUBMISSION_APPROVED = "TASK_SUBMISSION_APPROVED";

    private final ActivityEventRepository activityEventRepository;
    private final UserRepository userRepository;

    public ActivityEventService(ActivityEventRepository activityEventRepository, UserRepository userRepository) {
        this.activityEventRepository = activityEventRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public ActivityEventPageResponse listMine(Long userId, int page, int size) {
        Page<ActivityEventResponse> events = activityEventRepository.findAllByUser_UserId(userId,
            PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("activityId"))))
            .map(ActivityEventResponse::from);
        return ActivityEventPageResponse.from(events);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void record(Long recipientId, User actor, String eventType, String entityType,
                       Long entityId, String description) {
        if (recipientId == null || actor == null || recipientId.equals(actor.getUserId())) return;
        User recipient = userRepository.findById(recipientId).orElse(null);
        if (recipient == null || !Boolean.TRUE.equals(recipient.getIsActive())) return;

        ActivityEvent event = new ActivityEvent();
        event.setUser(recipient);
        event.setActor(actor);
        event.setEventType(eventType);
        event.setEntityType(entityType);
        event.setEntityId(entityId);
        event.setDescription(description);
        event.setCreatedAt(OffsetDateTime.now());
        activityEventRepository.save(event);
    }
}
