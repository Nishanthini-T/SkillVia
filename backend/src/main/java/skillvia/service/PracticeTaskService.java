package skillvia.service;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import skillvia.dto.PracticeTaskCreateRequest;
import skillvia.dto.PracticeTaskResponse;
import skillvia.dto.PracticeTaskUpdateRequest;
import skillvia.dto.PageResponse;
import skillvia.dto.TaskResourceRequest;
import skillvia.dto.TaskResourceResponse;
import skillvia.dto.TaskReviewRequest;
import skillvia.dto.TaskSubmissionRequest;
import skillvia.dto.TaskSubmissionResponse;
import skillvia.entity.ConnectionStatus;
import skillvia.entity.PracticeTask;
import skillvia.entity.PracticeTaskStatus;
import skillvia.entity.Skill;
import skillvia.entity.TaskResource;
import skillvia.entity.TaskReviewDecision;
import skillvia.entity.TaskSubmission;
import skillvia.entity.TaskSubmissionStatus;
import skillvia.entity.TaskDifficulty;
import skillvia.entity.User;
import skillvia.repository.ConnectionRepository;
import skillvia.repository.PracticeTaskRepository;
import skillvia.repository.SkillRepository;
import skillvia.repository.TaskResourceRepository;
import skillvia.repository.TaskSubmissionRepository;
import skillvia.repository.UserRepository;

@Service
public class PracticeTaskService {
    private static final Set<PracticeTaskStatus> IMMUTABLE_TASK_STATUSES =
        Set.of(PracticeTaskStatus.CANCELLED, PracticeTaskStatus.COMPLETED);

    private final PracticeTaskRepository taskRepository;
    private final TaskResourceRepository resourceRepository;
    private final TaskSubmissionRepository submissionRepository;
    private final ConnectionRepository connectionRepository;
    private final UserRepository userRepository;
    private final SkillRepository skillRepository;
    private final CurrentUserService currentUserService;
    private final ActivityEventService activityEventService;

    public PracticeTaskService(PracticeTaskRepository taskRepository,
                               TaskResourceRepository resourceRepository,
                               TaskSubmissionRepository submissionRepository,
                               ConnectionRepository connectionRepository,
                               UserRepository userRepository,
                               SkillRepository skillRepository,
                               CurrentUserService currentUserService,
                               ActivityEventService activityEventService) {
        this.taskRepository = taskRepository;
        this.resourceRepository = resourceRepository;
        this.submissionRepository = submissionRepository;
        this.connectionRepository = connectionRepository;
        this.userRepository = userRepository;
        this.skillRepository = skillRepository;
        this.currentUserService = currentUserService;
        this.activityEventService = activityEventService;
    }

    @Transactional
    public PracticeTaskResponse create(PracticeTaskCreateRequest request) {
        User creator = currentUserService.getCurrentUser();
        if (creator.getUserId().equals(request.assigneeId())) {
            throw badRequest("A task cannot be assigned to its creator");
        }
        User assignee = userRepository.findById(request.assigneeId())
            .orElseThrow(() -> notFound("Assignee not found"));
        if (!Boolean.TRUE.equals(assignee.getIsActive())) {
            throw notFound("Assignee not found");
        }
        var connection = connectionRepository.findPairForUpdate(creator.getUserId(), assignee.getUserId())
            .orElseThrow(() -> conflict("Tasks can only be assigned to an accepted connection"));
        if (connection.getStatus() != ConnectionStatus.ACCEPTED) {
            throw conflict("Tasks can only be assigned to an accepted connection");
        }
        Skill skill = skillRepository.findById(request.skillId())
            .orElseThrow(() -> notFound("Skill not found"));
        validateDueAt(request.dueAt());

        OffsetDateTime now = OffsetDateTime.now();
        PracticeTask task = new PracticeTask();
        task.setCreator(creator);
        task.setAssignee(assignee);
        task.setSkill(skill);
        task.setTitle(request.title().trim());
        task.setDescription(request.description());
        task.setLearningObjectives(request.learningObjectives());
        task.setDifficulty(request.difficulty());
        task.setAssignedAt(now);
        task.setDueAt(request.dueAt());
        task.setStatus(PracticeTaskStatus.ASSIGNED);
        task.setCreatedAt(now);
        task.setUpdatedAt(now);
        PracticeTask saved = taskRepository.saveAndFlush(task);
        for (TaskResourceRequest resource : safeResources(request.resources())) {
            resourceRepository.save(toResource(saved, resource, now));
        }
        activityEventService.record(assignee.getUserId(), creator, ActivityEventService.PRACTICE_TASK_ASSIGNED,
            "PRACTICE_TASK", saved.getTaskId(), "A practice task was assigned to you.");
        return response(saved, resourceRepository.findAllByTask_TaskIdOrderByResourceIdAsc(saved.getTaskId()));
    }

    @Transactional(readOnly = true)
    public List<PracticeTaskResponse> listMine(String roleValue, String statusValue) {
        Long userId = currentUserService.getCurrentUser().getUserId();
        String role = roleValue == null ? "" : roleValue.trim().toLowerCase();
        if (!role.equals("created") && !role.equals("assigned")) throw badRequest("Role must be created or assigned");
        PracticeTaskStatus status = parseStatus(statusValue);
        Page<PracticeTask> result = taskRepository.findPageForUser(userId, role, status, null, null,
            org.springframework.data.domain.Pageable.unpaged(org.springframework.data.domain.Sort.by(
                org.springframework.data.domain.Sort.Order.desc("createdAt"),
                org.springframework.data.domain.Sort.Order.desc("taskId"))));
        List<PracticeTask> tasks = result.getContent();
        if (tasks.isEmpty()) return List.of();
        List<Long> taskIds = tasks.stream().map(PracticeTask::getTaskId).toList();
        Map<Long, List<TaskResourceResponse>> resources = resourceRepository
            .findAllByTask_TaskIdInOrderByTask_TaskIdAscResourceIdAsc(taskIds).stream()
            .map(TaskResourceResponse::from)
            .collect(Collectors.groupingBy(TaskResourceResponse::taskId));
        return tasks.stream().map(task -> PracticeTaskResponse.from(task,
            resources.getOrDefault(task.getTaskId(), List.of()))).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<PracticeTaskResponse> listMinePage(String roleValue, String statusValue,
                                                            String difficultyValue, String search,
                                                            Pageable pageable) {
        String role = roleValue == null ? "" : roleValue.trim().toLowerCase(java.util.Locale.ROOT);
        if (!role.equals("created") && !role.equals("assigned")) throw badRequest("Role must be created or assigned");
        PracticeTaskStatus status = parseStatus(statusValue);
        TaskDifficulty difficulty = null;
        if (difficultyValue != null && !difficultyValue.isBlank()) {
            try {
                difficulty = TaskDifficulty.valueOf(difficultyValue.trim().toUpperCase(java.util.Locale.ROOT));
            } catch (IllegalArgumentException exception) {
                throw badRequest("Difficulty is invalid");
            }
        }
        String term = search == null || search.isBlank() ? null : search.trim();
        Page<PracticeTask> tasks = taskRepository.findPageForUser(
            currentUserService.getCurrentUser().getUserId(), role, status, difficulty, term, pageable);
        if (tasks.isEmpty()) return PageResponse.from(tasks, List.of());
        List<Long> taskIds = tasks.getContent().stream().map(PracticeTask::getTaskId).toList();
        Map<Long, List<TaskResourceResponse>> resources = resourceRepository
            .findAllByTask_TaskIdInOrderByTask_TaskIdAscResourceIdAsc(taskIds).stream()
            .map(TaskResourceResponse::from)
            .collect(Collectors.groupingBy(TaskResourceResponse::taskId));
        List<PracticeTaskResponse> content = tasks.getContent().stream().map(task -> PracticeTaskResponse.from(task,
            resources.getOrDefault(task.getTaskId(), List.of()))).toList();
        return PageResponse.from(tasks, content);
    }

    @Transactional(readOnly = true)
    public PracticeTaskResponse get(Long taskId) {
        PracticeTask task = findAccessible(taskId);
        return response(task, resourceRepository.findAllByTask_TaskIdOrderByResourceIdAsc(taskId));
    }

    @Transactional
    public PracticeTaskResponse update(Long taskId, PracticeTaskUpdateRequest request) {
        PracticeTask task = findTaskForUpdate(taskId);
        requireCreator(task);
        requireEditable(task);
        validateDueAt(request.dueAt());
        task.setTitle(request.title().trim());
        task.setDescription(request.description());
        task.setLearningObjectives(request.learningObjectives());
        task.setDifficulty(request.difficulty());
        task.setDueAt(request.dueAt());
        task.setUpdatedAt(OffsetDateTime.now());
        return response(taskRepository.save(task), resourceRepository.findAllByTask_TaskIdOrderByResourceIdAsc(taskId));
    }

    @Transactional
    public PracticeTaskResponse cancel(Long taskId) {
        PracticeTask task = findTaskForUpdate(taskId);
        requireCreator(task);
        if (IMMUTABLE_TASK_STATUSES.contains(task.getStatus())) {
            throw conflict("Completed or cancelled tasks cannot be cancelled");
        }
        task.setStatus(PracticeTaskStatus.CANCELLED);
        task.setUpdatedAt(OffsetDateTime.now());
        return response(taskRepository.save(task), resourceRepository.findAllByTask_TaskIdOrderByResourceIdAsc(taskId));
    }

    @Transactional
    public TaskResourceResponse addResource(Long taskId, TaskResourceRequest request) {
        PracticeTask task = findTaskForUpdate(taskId);
        requireCreator(task);
        requireEditable(task);
        return TaskResourceResponse.from(resourceRepository.save(toResource(task, request, OffsetDateTime.now())));
    }

    @Transactional
    public TaskResourceResponse updateResource(Long taskId, Long resourceId, TaskResourceRequest request) {
        PracticeTask task = findTaskForUpdate(taskId);
        requireCreator(task);
        requireEditable(task);
        TaskResource resource = resourceRepository.findByResourceIdAndTask_TaskId(resourceId, taskId)
            .orElseThrow(() -> notFound("Task resource not found"));
        applyResource(resource, request);
        return TaskResourceResponse.from(resourceRepository.save(resource));
    }

    @Transactional
    public void deleteResource(Long taskId, Long resourceId) {
        PracticeTask task = findTaskForUpdate(taskId);
        requireCreator(task);
        requireEditable(task);
        TaskResource resource = resourceRepository.findByResourceIdAndTask_TaskId(resourceId, taskId)
            .orElseThrow(() -> notFound("Task resource not found"));
        resourceRepository.delete(resource);
    }

    @Transactional
    public TaskSubmissionResponse submit(Long taskId, TaskSubmissionRequest request) {
        PracticeTask task = findTaskForUpdate(taskId);
        User currentUser = currentUserService.getCurrentUser();
        if (!task.getAssignee().getUserId().equals(currentUser.getUserId())) {
            throw notFound("Task not found");
        }
        if (IMMUTABLE_TASK_STATUSES.contains(task.getStatus())) {
            throw conflict("Submissions are not allowed for completed or cancelled tasks");
        }
        if (allBlank(request.workUrl(), request.githubUrl(), request.demoUrl())) {
            throw badRequest("Add at least one Work URL, GitHub URL, or Demo URL before submitting.");
        }
        var latest = submissionRepository.findFirstByTask_TaskIdAndUser_UserIdOrderByAttemptNumberDesc(
            taskId, currentUser.getUserId());
        int attemptNumber = 1;
        if (latest.isPresent()) {
            if (latest.get().getStatus() != TaskSubmissionStatus.REVISION_REQUESTED) {
                throw conflict("Resubmission is allowed only after a revision is requested");
            }
            attemptNumber = latest.get().getAttemptNumber() + 1;
        }
        OffsetDateTime now = OffsetDateTime.now();
        TaskSubmission submission = new TaskSubmission();
        submission.setTask(task);
        submission.setUser(currentUser);
        submission.setAttemptNumber(attemptNumber);
        submission.setSubmissionText(request.submissionText());
        submission.setWorkUrl(request.workUrl());
        submission.setGithubUrl(request.githubUrl());
        submission.setDemoUrl(request.demoUrl());
        submission.setAdditionalComments(request.additionalComments());
        submission.setStatus(TaskSubmissionStatus.SUBMITTED);
        submission.setSubmittedAt(now);
        TaskSubmission saved = submissionRepository.saveAndFlush(submission);
        task.setStatus(PracticeTaskStatus.SUBMITTED);
        task.setUpdatedAt(now);
        taskRepository.save(task);
        activityEventService.record(task.getCreator().getUserId(), currentUser,
            ActivityEventService.TASK_SUBMISSION_RECEIVED, "TASK_SUBMISSION", saved.getSubmissionId(),
            "A practice task submission was received.");
        return TaskSubmissionResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<TaskSubmissionResponse> submissions(Long taskId) {
        findAccessible(taskId);
        return submissionRepository.findAllByTask_TaskIdOrderByAttemptNumberAsc(taskId).stream()
            .map(TaskSubmissionResponse::from).toList();
    }

    @Transactional
    public TaskSubmissionResponse review(Long taskId, Long submissionId, TaskReviewRequest request) {
        PracticeTask task = findTaskForUpdate(taskId);
        requireCreator(task);
        TaskSubmission submission = submissionRepository.findScoped(submissionId, taskId)
            .orElseThrow(() -> notFound("Submission not found"));
        if (submission.getStatus() != TaskSubmissionStatus.SUBMITTED) {
            throw conflict("Only submitted work that has not been reviewed can be reviewed");
        }
        if (request.score() != null && request.score().stripTrailingZeros().scale() > 2) {
            throw badRequest("Score may have at most two decimal places");
        }
        if (IMMUTABLE_TASK_STATUSES.contains(task.getStatus())) {
            throw conflict("Completed or cancelled tasks cannot be reviewed");
        }
        OffsetDateTime now = OffsetDateTime.now();
        submission.setReviewer(currentUserService.getCurrentUser());
        submission.setReviewedAt(now);
        submission.setReviewComments(request.reviewComments());
        submission.setScore(request.score());
        if (request.decision() == TaskReviewDecision.APPROVED) {
            submission.setStatus(TaskSubmissionStatus.APPROVED);
            task.setStatus(PracticeTaskStatus.COMPLETED);
            activityEventService.record(task.getAssignee().getUserId(), currentUserService.getCurrentUser(),
                ActivityEventService.TASK_SUBMISSION_APPROVED, "TASK_SUBMISSION", submission.getSubmissionId(),
                "Your task submission was approved.");
        } else {
            submission.setStatus(TaskSubmissionStatus.REVISION_REQUESTED);
            task.setStatus(PracticeTaskStatus.REVISION_REQUESTED);
            activityEventService.record(task.getAssignee().getUserId(), currentUserService.getCurrentUser(),
                ActivityEventService.TASK_REVISION_REQUESTED, "TASK_SUBMISSION", submission.getSubmissionId(),
                "A revision was requested for your task submission.");
        }
        task.setUpdatedAt(now);
        taskRepository.save(task);
        return TaskSubmissionResponse.from(submissionRepository.save(submission));
    }

    private PracticeTask findAccessible(Long taskId) {
        Long userId = currentUserService.getCurrentUser().getUserId();
        PracticeTask task = taskRepository.findDetailedById(taskId)
            .orElseThrow(() -> notFound("Task not found"));
        if (!task.getCreator().getUserId().equals(userId) && !task.getAssignee().getUserId().equals(userId)) {
            throw notFound("Task not found");
        }
        return task;
    }

    private PracticeTask findTaskForUpdate(Long taskId) {
        return taskRepository.findByIdForUpdate(taskId).orElseThrow(() -> notFound("Task not found"));
    }

    private void requireCreator(PracticeTask task) {
        if (!task.getCreator().getUserId().equals(currentUserService.getCurrentUser().getUserId())) {
            throw notFound("Task not found");
        }
    }

    private void requireEditable(PracticeTask task) {
        if (IMMUTABLE_TASK_STATUSES.contains(task.getStatus())) {
            throw conflict("Completed or cancelled tasks cannot be edited");
        }
    }

    private void validateDueAt(OffsetDateTime dueAt) {
        if (dueAt != null && !dueAt.isAfter(OffsetDateTime.now())) {
            throw badRequest("Due date must be in the future");
        }
    }

    private PracticeTaskStatus parseStatus(String statusValue) {
        if (statusValue == null || statusValue.isBlank()) return null;
        try {
            return PracticeTaskStatus.valueOf(statusValue.trim().toUpperCase());
        } catch (IllegalArgumentException exception) {
            throw badRequest("Unsupported task status");
        }
    }

    private TaskResource toResource(PracticeTask task, TaskResourceRequest request, OffsetDateTime now) {
        TaskResource resource = new TaskResource();
        resource.setTask(task);
        resource.setCreatedAt(now);
        applyResource(resource, request);
        return resource;
    }

    private void applyResource(TaskResource resource, TaskResourceRequest request) {
        resource.setResourceTitle(trimToNull(request.resourceTitle()));
        resource.setResourceUrl(request.resourceUrl().trim());
        resource.setResourceType(trimToNull(request.resourceType()));
    }

    private List<TaskResourceRequest> safeResources(List<TaskResourceRequest> resources) {
        return resources == null ? List.of() : new ArrayList<>(resources);
    }

    private boolean allBlank(String... values) {
        for (String value : values) if (value != null && !value.isBlank()) return false;
        return true;
    }

    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private PracticeTaskResponse response(PracticeTask task, List<TaskResource> resources) {
        return PracticeTaskResponse.from(task, resources.stream().map(TaskResourceResponse::from).toList());
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private ResponseStatusException notFound(String message) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, message);
    }

    private ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }
}
