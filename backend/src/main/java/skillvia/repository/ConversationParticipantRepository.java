package skillvia.repository;

import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import skillvia.entity.ConversationParticipant;

public interface ConversationParticipantRepository extends JpaRepository<ConversationParticipant, Long> {
    @EntityGraph(attributePaths = {"conversation", "user"})
    Optional<ConversationParticipant> findByConversation_ConversationIdAndUser_UserId(Long conversationId, Long userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select cp from ConversationParticipant cp where cp.conversation.conversationId = :conversationId " +
        "and cp.user.userId = :userId")
    Optional<ConversationParticipant> findForUserAndConversationForUpdate(
        @Param("conversationId") Long conversationId, @Param("userId") Long userId);
}
