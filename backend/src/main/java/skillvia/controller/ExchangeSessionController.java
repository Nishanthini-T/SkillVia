package skillvia.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.util.List;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import skillvia.dto.ExchangeSessionCreateRequest;
import skillvia.dto.ExchangeSessionResponse;
import skillvia.dto.ExchangeSessionUpdateRequest;
import skillvia.dto.SessionTopicRequest;
import skillvia.dto.SessionTopicResponse;
import skillvia.service.ExchangeSessionService;
import skillvia.service.PaginationSupport;

@Validated
@RestController
@RequestMapping("/api/exchange-sessions")
public class ExchangeSessionController {
    private final ExchangeSessionService sessionService;

    public ExchangeSessionController(ExchangeSessionService sessionService) {
        this.sessionService = sessionService;
    }

    @PostMapping
    public ResponseEntity<ExchangeSessionResponse> create(@Valid @RequestBody ExchangeSessionCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(sessionService.create(request));
    }

    @GetMapping("/me")
    public Object listMine(@RequestParam(required = false) String period,
                           @RequestParam(required = false) String status,
                           @RequestParam(required = false) String exchangeType,
                           @RequestParam(required = false) String search,
                           @RequestParam(required = false) Integer page,
                           @RequestParam(required = false) Integer size,
                           @RequestParam(required = false) String sort,
                           @RequestParam(required = false) String direction) {
        Pageable pageable = PaginationSupport.pageable(page, size, sort, direction, "scheduledDate,startTime",
            Set.of("scheduledDate", "startTime", "createdAt", "updatedAt", "title", "status"), "sessionId");
        return sessionService.listMinePage(period, status, exchangeType, search, pageable);
    }

    @GetMapping("/{sessionId}")
    public ExchangeSessionResponse get(@PathVariable @Positive Long sessionId) {
        return sessionService.get(sessionId);
    }

    @PutMapping("/{sessionId}")
    public ExchangeSessionResponse update(@PathVariable @Positive Long sessionId,
                                         @Valid @RequestBody ExchangeSessionUpdateRequest request) {
        return sessionService.update(sessionId, request);
    }

    @PutMapping("/{sessionId}/cancel")
    public ExchangeSessionResponse cancel(@PathVariable @Positive Long sessionId) {
        return sessionService.cancel(sessionId);
    }

    @PutMapping("/{sessionId}/complete")
    public ExchangeSessionResponse complete(@PathVariable @Positive Long sessionId) {
        return sessionService.complete(sessionId);
    }

    @GetMapping("/{sessionId}/topics")
    public List<SessionTopicResponse> topics(@PathVariable @Positive Long sessionId) {
        return sessionService.listTopics(sessionId);
    }

    @PostMapping("/{sessionId}/topics")
    public ResponseEntity<SessionTopicResponse> addTopic(@PathVariable @Positive Long sessionId,
                                                        @Valid @RequestBody SessionTopicRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(sessionService.addTopic(sessionId, request));
    }

    @PutMapping("/{sessionId}/topics/{topicId}")
    public SessionTopicResponse updateTopic(@PathVariable @Positive Long sessionId,
                                            @PathVariable @Positive Long topicId,
                                            @Valid @RequestBody SessionTopicRequest request) {
        return sessionService.updateTopic(sessionId, topicId, request);
    }

    @DeleteMapping("/{sessionId}/topics/{topicId}")
    public ResponseEntity<Void> deleteTopic(@PathVariable @Positive Long sessionId,
                                            @PathVariable @Positive Long topicId) {
        sessionService.deleteTopic(sessionId, topicId);
        return ResponseEntity.noContent().build();
    }
}
