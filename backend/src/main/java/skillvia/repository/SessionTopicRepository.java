package skillvia.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import skillvia.entity.SessionTopic;

public interface SessionTopicRepository extends JpaRepository<SessionTopic, Long> {
    List<SessionTopic> findAllBySession_SessionIdOrderByDisplayOrderAscTopicIdAsc(Long sessionId);
    Optional<SessionTopic> findByTopicIdAndSession_SessionId(Long topicId, Long sessionId);
}
