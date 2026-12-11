package skillvia.dto;

import java.math.BigDecimal;

public record ProfileStatisticsResponse(long totalConnections, long completedExchanges,
                                       long feedbackCount, BigDecimal averageRating) {}
