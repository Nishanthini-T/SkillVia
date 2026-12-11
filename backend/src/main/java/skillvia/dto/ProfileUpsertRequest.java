package skillvia.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ProfileUpsertRequest(
    @Size(max = 5000, message = "Bio must be at most 5000 characters") String bio,
    @Size(max = 150, message = "College must be at most 150 characters") String college,
    @Size(max = 100, message = "Department must be at most 100 characters") String department,
    @Size(max = 30, message = "Year must be at most 30 characters") String year,
    @Size(max = 150, message = "Location must be at most 150 characters") String location,
    @Size(max = 5000, message = "Interests must be at most 5000 characters") String interests,
    @Size(max = 5000, message = "Learning goals must be at most 5000 characters") String learningGoals,
    @Size(max = 100, message = "Preferred learning style must be at most 100 characters") String preferredLearningStyle,
    @Size(max = 2048, message = "Profile image URL must be at most 2048 characters")
    @Pattern(regexp = "^$|https?://\\S+$", message = "Profile image URL must use HTTP or HTTPS") String profileImageUrl
) {}
