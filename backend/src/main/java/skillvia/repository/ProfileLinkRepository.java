package skillvia.repository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import skillvia.entity.ProfileLink;
import skillvia.entity.ProfileLinkType;

public interface ProfileLinkRepository extends JpaRepository<ProfileLink, Long> {
    List<ProfileLink> findAllByUser_UserIdOrderByLinkTypeAsc(Long userId);
    Optional<ProfileLink> findByLinkIdAndUser_UserId(Long linkId, Long userId);
    boolean existsByUser_UserIdAndLinkType(Long userId, ProfileLinkType linkType);
    boolean existsByUser_UserIdAndLinkTypeAndLinkIdNot(Long userId, ProfileLinkType linkType, Long linkId);
}
