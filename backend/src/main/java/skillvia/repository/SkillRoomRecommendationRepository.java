package skillvia.repository;

import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import skillvia.dto.SkillRoomMatchProjection;
import skillvia.entity.ConnectionStatus;
import skillvia.entity.SkillType;
import skillvia.entity.UserSkill;

public interface SkillRoomRecommendationRepository extends JpaRepository<UserSkill, Long> {
    @Query("select candidate.userId as userId, candidate.userCode as userCode, " +
        "candidate.fullName as fullName, candidate.participationType as participationType, " +
        "profile.profileImageUrl as profileImageUrl, profile.bio as bio, profile.college as college, " +
        "profile.department as department, profile.year as studyYear, profile.location as location, " +
        "profile.interests as interests, profile.learningGoals as learningGoals, " +
        "profile.preferredLearningStyle as preferredLearningStyle, skill.skillName as skillName " +
        "from UserSkill candidateSkill join candidateSkill.user candidate join candidateSkill.skill skill " +
        "left join Profile profile on profile.user = candidate " +
        "where candidateSkill.skillType = :candidateRole and candidate.isActive = true " +
        "and candidate.userId <> :requesterId " +
        "and exists (select mine.userSkillId from UserSkill mine where mine.user.userId = :requesterId " +
        "and mine.skill = candidateSkill.skill and mine.skillType = :requesterRole) " +
        "and not exists (select c.connectionId from Connection c where " +
        "((c.sender.userId = :requesterId and c.receiver.userId = candidate.userId) or " +
        "(c.sender.userId = candidate.userId and c.receiver.userId = :requesterId)) " +
        "and c.status in :excludedStatuses) order by candidate.fullName, candidate.userId, skill.skillName")
    List<SkillRoomMatchProjection> findMatches(@Param("requesterId") Long requesterId,
        @Param("requesterRole") SkillType requesterRole,
        @Param("candidateRole") SkillType candidateRole,
        @Param("excludedStatuses") Collection<ConnectionStatus> excludedStatuses);
}
