package skillvia.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.util.List;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import skillvia.dto.FeedbackRequest;
import skillvia.dto.FeedbackResponse;
import skillvia.dto.FeedbackStatisticsResponse;
import skillvia.service.FeedbackService;
import skillvia.service.PaginationSupport;

@Validated
@RestController
@RequestMapping("/api")
public class FeedbackController {
    private final FeedbackService feedbackService;

    public FeedbackController(FeedbackService feedbackService) {
        this.feedbackService = feedbackService;
    }

    @GetMapping("/feedback/statistics")
    public FeedbackStatisticsResponse statistics() {
        return feedbackService.statistics();
    }

    @PostMapping("/exchange-sessions/{sessionId}/feedback")
    public ResponseEntity<FeedbackResponse> submit(@PathVariable @Positive Long sessionId,
                                                   @Valid @RequestBody FeedbackRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(feedbackService.submit(sessionId, request));
    }

    @GetMapping("/feedback/given")
    public Object given(@org.springframework.web.bind.annotation.RequestParam(required = false) Integer rating,
                        @org.springframework.web.bind.annotation.RequestParam(required = false) String skill,
                        @org.springframework.web.bind.annotation.RequestParam(required = false) Integer days,
                        @org.springframework.web.bind.annotation.RequestParam(required = false) String search,
                        @org.springframework.web.bind.annotation.RequestParam(required = false) Integer page,
                        @org.springframework.web.bind.annotation.RequestParam(required = false) Integer size,
                        @org.springframework.web.bind.annotation.RequestParam(required = false) String sort,
                        @org.springframework.web.bind.annotation.RequestParam(required = false) String direction) {
        Pageable pageable = PaginationSupport.pageable(page, size, sort, direction, "createdAt",
            Set.of("createdAt", "overallRating", "feedbackId"), "feedbackId");
        return feedbackService.givenPage(rating, skill, days, search, pageable);
    }

    @GetMapping("/feedback/received")
    public Object received(@org.springframework.web.bind.annotation.RequestParam(required = false) Integer rating,
                           @org.springframework.web.bind.annotation.RequestParam(required = false) String skill,
                           @org.springframework.web.bind.annotation.RequestParam(required = false) Integer days,
                           @org.springframework.web.bind.annotation.RequestParam(required = false) String search,
                           @org.springframework.web.bind.annotation.RequestParam(required = false) Integer page,
                           @org.springframework.web.bind.annotation.RequestParam(required = false) Integer size,
                           @org.springframework.web.bind.annotation.RequestParam(required = false) String sort,
                           @org.springframework.web.bind.annotation.RequestParam(required = false) String direction) {
        Pageable pageable = PaginationSupport.pageable(page, size, sort, direction, "createdAt",
            Set.of("createdAt", "overallRating", "feedbackId"), "feedbackId");
        return feedbackService.receivedPage(rating, skill, days, search, pageable);
    }
}
