package skillvia.dto;

import java.util.List;

public record SkillRoomRecommendationResponse(
    Long userId,
    String userCode,
    String fullName,
    String participationType,
    String profileImageUrl,
    String bio,
    String college,
    String department,
    String studyYear,
    String location,
    String interests,
    String learningGoals,
    String preferredLearningStyle,
    List<String> skillsTheyCanTeach,
    List<String> skillsTheyWantToLearn
) {}
