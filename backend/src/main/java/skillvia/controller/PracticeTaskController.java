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
import skillvia.dto.PracticeTaskCreateRequest;
import skillvia.dto.PracticeTaskResponse;
import skillvia.dto.PracticeTaskUpdateRequest;
import skillvia.dto.TaskResourceRequest;
import skillvia.dto.TaskResourceResponse;
import skillvia.dto.TaskReviewRequest;
import skillvia.dto.TaskSubmissionRequest;
import skillvia.dto.TaskSubmissionResponse;
import skillvia.service.PracticeTaskService;
import skillvia.service.PaginationSupport;

@Validated
@RestController
@RequestMapping("/api/practice-tasks")
public class PracticeTaskController {
    private final PracticeTaskService taskService;

    public PracticeTaskController(PracticeTaskService taskService) {
        this.taskService = taskService;
    }

    @PostMapping
    public ResponseEntity<PracticeTaskResponse> create(@Valid @RequestBody PracticeTaskCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(taskService.create(request));
    }

    @GetMapping("/me")
    public Object listMine(@RequestParam String role,
                           @RequestParam(required = false) String status,
                           @RequestParam(required = false) String difficulty,
                           @RequestParam(required = false) String search,
                           @RequestParam(required = false) Integer page,
                           @RequestParam(required = false) Integer size,
                           @RequestParam(required = false) String sort,
                           @RequestParam(required = false) String direction) {
        Pageable pageable = PaginationSupport.pageable(page, size, sort, direction, "createdAt",
            Set.of("createdAt", "updatedAt", "dueAt", "title", "difficulty", "status"), "taskId");
        return taskService.listMinePage(role, status, difficulty, search, pageable);
    }

    @GetMapping("/{taskId}")
    public PracticeTaskResponse get(@PathVariable @Positive Long taskId) {
        return taskService.get(taskId);
    }

    @PutMapping("/{taskId}")
    public PracticeTaskResponse update(@PathVariable @Positive Long taskId,
                                       @Valid @RequestBody PracticeTaskUpdateRequest request) {
        return taskService.update(taskId, request);
    }

    @PutMapping("/{taskId}/cancel")
    public PracticeTaskResponse cancel(@PathVariable @Positive Long taskId) {
        return taskService.cancel(taskId);
    }

    @PostMapping("/{taskId}/resources")
    public ResponseEntity<TaskResourceResponse> addResource(@PathVariable @Positive Long taskId,
                                                            @Valid @RequestBody TaskResourceRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(taskService.addResource(taskId, request));
    }

    @PutMapping("/{taskId}/resources/{resourceId}")
    public TaskResourceResponse updateResource(@PathVariable @Positive Long taskId,
                                               @PathVariable @Positive Long resourceId,
                                               @Valid @RequestBody TaskResourceRequest request) {
        return taskService.updateResource(taskId, resourceId, request);
    }

    @DeleteMapping("/{taskId}/resources/{resourceId}")
    public ResponseEntity<Void> deleteResource(@PathVariable @Positive Long taskId,
                                               @PathVariable @Positive Long resourceId) {
        taskService.deleteResource(taskId, resourceId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{taskId}/submissions")
    public ResponseEntity<TaskSubmissionResponse> submit(@PathVariable @Positive Long taskId,
                                                         @Valid @RequestBody TaskSubmissionRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(taskService.submit(taskId, request));
    }

    @GetMapping("/{taskId}/submissions")
    public List<TaskSubmissionResponse> submissions(@PathVariable @Positive Long taskId) {
        return taskService.submissions(taskId);
    }

    @PutMapping("/{taskId}/submissions/{submissionId}/review")
    public TaskSubmissionResponse review(@PathVariable @Positive Long taskId,
                                         @PathVariable @Positive Long submissionId,
                                         @Valid @RequestBody TaskReviewRequest request) {
        return taskService.review(taskId, submissionId, request);
    }
}
