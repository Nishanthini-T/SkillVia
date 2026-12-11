package skillvia.dto;

import java.time.Instant;

public record ConversationSummaryResponse(
    Long conversationId,
    ChatUserResponse otherParticipant,
    String lastMessagePreview,
    Instant lastMessageAt,
    Long unreadCount,
    boolean isPinned,
    Instant updatedAt
) {
    public static ConversationSummaryResponse from(ConversationSummaryProjection projection) {
        return new ConversationSummaryResponse(projection.getConversationId(),
            new ChatUserResponse(projection.getOtherUserId(), projection.getOtherUserCode(),
                projection.getOtherFullName(), projection.getOtherProfileImageUrl()),
            projection.getLastMessagePreview(), projection.getLastMessageAt(), projection.getUnreadCount(),
            Boolean.TRUE.equals(projection.getIsPinned()), projection.getUpdatedAt());
    }
}
