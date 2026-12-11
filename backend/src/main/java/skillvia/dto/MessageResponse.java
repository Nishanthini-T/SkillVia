package skillvia.dto;

import java.time.OffsetDateTime;
import skillvia.entity.Message;

public record MessageResponse(Long messageId, Long conversationId, ChatUserResponse sender,
                              String messageText, OffsetDateTime sentAt, OffsetDateTime editedAt,
                              boolean isDeleted) {
    private static final String DELETED_PLACEHOLDER = "[deleted message]";

    public static MessageResponse from(Message message) {
        boolean deleted = Boolean.TRUE.equals(message.getIsDeleted());
        return new MessageResponse(message.getMessageId(), message.getConversation().getConversationId(),
            ChatUserResponse.from(message.getSender()), deleted ? DELETED_PLACEHOLDER : message.getMessageText(),
            message.getSentAt(), message.getEditedAt(), deleted);
    }
}
