package skillvia.dto;

import java.math.BigDecimal;
import java.util.List;

public record FeedbackStatisticsResponse(long givenCount, long receivedCount, BigDecimal averageRating,
                                        List<Long> reviewedSessionIds, List<String> givenSkills,
                                        List<String> receivedSkills, List<RatingCount> ratingCounts) {
    public record RatingCount(int rating, long count) {}
}
