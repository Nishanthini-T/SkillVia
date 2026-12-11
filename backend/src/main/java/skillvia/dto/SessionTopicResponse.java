package skillvia.dto;

import skillvia.entity.SessionTopic;

public record SessionTopicResponse(Long topicId, Long sessionId, String topicName, Integer displayOrder) {
    public static SessionTopicResponse from(SessionTopic topic) {
        return new SessionTopicResponse(topic.getTopicId(), topic.getSession().getSessionId(),
            topic.getTopicName(), topic.getDisplayOrder());
    }
}
