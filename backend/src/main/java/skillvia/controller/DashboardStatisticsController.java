package skillvia.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import skillvia.dto.DashboardStatisticsResponse;
import skillvia.service.StatisticsService;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardStatisticsController {
    private final StatisticsService statisticsService;

    public DashboardStatisticsController(StatisticsService statisticsService) {
        this.statisticsService = statisticsService;
    }

    @GetMapping("/statistics")
    public DashboardStatisticsResponse statistics() {
        return statisticsService.dashboardStatistics();
    }
}
