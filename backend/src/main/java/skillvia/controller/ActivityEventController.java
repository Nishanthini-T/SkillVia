package skillvia.controller;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import skillvia.dto.ActivityEventPageResponse;
import skillvia.service.ActivityEventService;
import skillvia.service.CurrentUserService;

@Validated
@RestController
@RequestMapping("/api/activity-events")
public class ActivityEventController {
    private final ActivityEventService activityEventService;
    private final CurrentUserService currentUserService;

    public ActivityEventController(ActivityEventService activityEventService, CurrentUserService currentUserService) {
        this.activityEventService = activityEventService;
        this.currentUserService = currentUserService;
    }

    @GetMapping("/me")
    public ActivityEventPageResponse listMine(@RequestParam(defaultValue = "0") @Min(0) int page,
                                              @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return activityEventService.listMine(currentUserService.getCurrentUser().getUserId(), page, size);
    }
}
