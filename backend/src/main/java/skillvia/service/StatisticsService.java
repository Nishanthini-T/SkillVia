package skillvia.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import skillvia.dto.DashboardStatisticsResponse;
import skillvia.dto.ProfileStatisticsResponse;
import skillvia.entity.ConnectionStatus;
import skillvia.entity.ExchangeSessionStatus;
import skillvia.entity.PracticeTaskStatus;
import skillvia.repository.ConnectionRepository;
import skillvia.repository.ExchangeSessionRepository;
import skillvia.repository.FeedbackRepository;
import skillvia.repository.PracticeTaskRepository;

@Service
public class StatisticsService {
    private final CurrentUserService currentUserService;
    private final ConnectionRepository connectionRepository;
    private final ExchangeSessionRepository sessionRepository;
    private final PracticeTaskRepository taskRepository;
    private final FeedbackRepository feedbackRepository;

    public StatisticsService(CurrentUserService currentUserService, ConnectionRepository connectionRepository,
                             ExchangeSessionRepository sessionRepository, PracticeTaskRepository taskRepository,
                             FeedbackRepository feedbackRepository) {
        this.currentUserService = currentUserService;
        this.connectionRepository = connectionRepository;
        this.sessionRepository = sessionRepository;
        this.taskRepository = taskRepository;
        this.feedbackRepository = feedbackRepository;
    }

    @Transactional(readOnly = true)
    public ProfileStatisticsResponse profileStatistics() {
        Long userId = currentUserService.getCurrentUser().getUserId();
        Object[] feedback = feedbackRepository.aggregateReceivedRatings(userId).get(0);
        long count = ((Number) feedback[0]).longValue();
        BigDecimal average = feedback[1] == null ? null : new BigDecimal(feedback[1].toString());
        return new ProfileStatisticsResponse(
            connectionRepository.countByOwnerAndStatus(userId, ConnectionStatus.ACCEPTED),
            sessionRepository.countByOwnerAndStatus(userId, ExchangeSessionStatus.COMPLETED),
            count, average);
    }

    @Transactional(readOnly = true)
    public DashboardStatisticsResponse dashboardStatistics() {
        Long userId = currentUserService.getCurrentUser().getUserId();
        return new DashboardStatisticsResponse(
            connectionRepository.countByOwnerAndStatus(userId, ConnectionStatus.ACCEPTED),
            sessionRepository.countUpcomingForUser(userId, LocalDate.now(), LocalTime.now()),
            taskRepository.countByAssignee_UserIdAndStatusIn(userId, List.of(PracticeTaskStatus.ASSIGNED,
                PracticeTaskStatus.IN_PROGRESS, PracticeTaskStatus.REVISION_REQUESTED, PracticeTaskStatus.OVERDUE)));
    }
}
