package skillvia.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import skillvia.dto.ConversationSummaryProjection;
import skillvia.entity.Conversation;

public interface ConversationRepository extends JpaRepository<Conversation, Long> {
    Optional<Conversation> findByUser1_UserIdAndUser2_UserId(Long user1Id, Long user2Id);

    @Query(value = """
        SELECT c.conversation_id AS "conversationId",
               other_user.user_id AS "otherUserId",
               other_user.user_code AS "otherUserCode",
               other_user.full_name AS "otherFullName",
               other_profile.profile_image_url AS "otherProfileImageUrl",
               CASE WHEN COALESCE(last_msg.is_deleted, false)
                    THEN '[deleted message]'
                    ELSE LEFT(last_msg.message_text, 200)
               END AS "lastMessagePreview",
               last_msg.sent_at AS "lastMessageAt",
               (SELECT COUNT(*)
                  FROM messages unread
                 WHERE unread.conversation_id = c.conversation_id
                   AND unread.sender_id <> :userId
                   AND COALESCE(unread.is_deleted, false) = false
                   AND (my_participant.last_read_at IS NULL OR unread.sent_at > my_participant.last_read_at)
               ) AS "unreadCount",
               my_participant.is_pinned AS "isPinned",
               c.updated_at AS "updatedAt"
          FROM conversations c
          JOIN conversation_participants my_participant
            ON my_participant.conversation_id = c.conversation_id
           AND my_participant.user_id = :userId
          JOIN conversation_participants other_participant
            ON other_participant.conversation_id = c.conversation_id
           AND other_participant.user_id <> :userId
          JOIN users other_user ON other_user.user_id = other_participant.user_id
          LEFT JOIN profiles other_profile ON other_profile.user_id = other_user.user_id
          LEFT JOIN LATERAL (
               SELECT m.message_text, m.sent_at, m.is_deleted
                 FROM messages m
                WHERE m.conversation_id = c.conversation_id
                ORDER BY m.sent_at DESC NULLS LAST, m.message_id DESC
                LIMIT 1
          ) last_msg ON true
         WHERE (:conversationId IS NULL OR c.conversation_id = :conversationId)
         ORDER BY COALESCE(my_participant.is_pinned, false) DESC,
                  COALESCE(last_msg.sent_at, c.updated_at) DESC NULLS LAST,
                  c.conversation_id DESC
        """, nativeQuery = true)
    List<ConversationSummaryProjection> findSummariesForUser(@Param("userId") Long userId,
                                                            @Param("conversationId") Long conversationId);
}
