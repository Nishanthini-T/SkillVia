package skillvia.dto;

import java.util.List;

public record PeerProfileResponse(
    Long userId,
    String userCode,
    String fullName,
    String participationType,
    String bio,
    String college,
    String department,
    String year,
    String location,
    String interests,
    String learningGoals,
    String preferredLearningStyle,
    String profileImageUrl,
    List<PeerSkillResponse> teachingSkills,
    List<PeerSkillResponse> learningSkills,
    PeerPreferencesResponse preferences,
    List<PublicProfileLinkResponse> publicLinks
) {}
