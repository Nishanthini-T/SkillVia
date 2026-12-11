package skillvia.dto;

public record DashboardStatisticsResponse(long totalConnections, long upcomingSessions,
                                          long pendingPracticeTasks) {}
