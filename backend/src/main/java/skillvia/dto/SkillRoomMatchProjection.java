package skillvia.dto;

/** A flat repository projection used to aggregate matching skill rows without loading entities. */
public interface SkillRoomMatchProjection {
    Long getUserId();
    String getUserCode();
    String getFullName();
    String getParticipationType();
    String getProfileImageUrl();
    String getBio();
    String getCollege();
    String getDepartment();
    String getStudyYear();
    String getLocation();
    String getInterests();
    String getLearningGoals();
    String getPreferredLearningStyle();
    String getSkillName();
}
