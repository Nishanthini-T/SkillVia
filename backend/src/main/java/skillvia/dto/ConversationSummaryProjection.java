package skillvia.dto;

import java.time.Instant;

public interface ConversationSummaryProjection {
    Long getConversationId();
    Long getOtherUserId();
    String getOtherUserCode();
    String getOtherFullName();
    String getOtherProfileImageUrl();
    String getLastMessagePreview();
    Instant getLastMessageAt();
    Long getUnreadCount();
    Boolean getIsPinned();
    Instant getUpdatedAt();
}
