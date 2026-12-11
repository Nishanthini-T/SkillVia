package skillvia.controller;

import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import skillvia.dto.SkillRoomRecommendationResponse;
import skillvia.service.SkillRoomRecommendationService;

@RestController
@RequestMapping("/api/skill-rooms")
public class SkillRoomController {
    private final SkillRoomRecommendationService recommendationService;

    public SkillRoomController(SkillRoomRecommendationService recommendationService) {
        this.recommendationService = recommendationService;
    }

    @GetMapping("/recommendations")
    public List<SkillRoomRecommendationResponse> recommendations() {
        return recommendationService.getRecommendations();
    }
}
