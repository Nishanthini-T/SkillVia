package skillvia.service;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import skillvia.dto.ExchangeSessionCreateRequest;
import skillvia.dto.ExchangeSessionResponse;
import skillvia.dto.ExchangeSessionUpdateRequest;
import skillvia.dto.PageResponse;
import skillvia.dto.SessionTopicRequest;
import skillvia.dto.SessionTopicResponse;
import skillvia.entity.ConnectionStatus;
import skillvia.entity.ExchangeSession;
import skillvia.entity.ExchangeSessionStatus;
import skillvia.entity.ExchangeType;
import skillvia.entity.SessionTopic;
import skillvia.entity.Skill;
import skillvia.entity.User;
import skillvia.repository.ConnectionRepository;
import skillvia.repository.ExchangeSessionRepository;
import skillvia.repository.SessionTopicRepository;
import skillvia.repository.SkillRepository;
import skillvia.repository.UserRepository;

@Service
public class ExchangeSessionService {
    private static final Set<Integer> ALLOWED_DURATIONS = Set.of(30, 45, 60, 90);
    private static final Set<ExchangeSessionStatus> CANCELLABLE_STATUSES = Set.of(
        ExchangeSessionStatus.SCHEDULED, ExchangeSessionStatus.CONFIRMED,
        ExchangeSessionStatus.IN_PROGRESS, ExchangeSessionStatus.RESCHEDULED);
    private static final Set<ExchangeSessionStatus> COMPLETABLE_STATUSES = Set.of(
        ExchangeSessionStatus.SCHEDULED, ExchangeSessionStatus.CONFIRMED,
        ExchangeSessionStatus.IN_PROGRESS);

    private final ExchangeSessionRepository sessionRepository;
    private final SessionTopicRepository topicRepository;
    private final ConnectionRepository connectionRepository;
    private final UserRepository userRepository;
    private final SkillRepository skillRepository;
    private final CurrentUserService currentUserService;
    private final ActivityEventService activityEventService;

    public ExchangeSessionService(ExchangeSessionRepository sessionRepository,
                                  SessionTopicRepository topicRepository,
                                  ConnectionRepository connectionRepository,
                                  UserRepository userRepository,
                                  SkillRepository skillRepository,
                                  CurrentUserService currentUserService,
                                  ActivityEventService activityEventService) {
        this.sessionRepository = sessionRepository;
        this.topicRepository = topicRepository;
        this.connectionRepository = connectionRepository;
        this.userRepository = userRepository;
        this.skillRepository = skillRepository;
        this.currentUserService = currentUserService;
        this.activityEventService = activityEventService;
    }

    @Transactional
    public ExchangeSessionResponse create(ExchangeSessionCreateRequest request) {
        User organizer = currentUserService.getCurrentUser();
        if (organizer.getUserId().equals(request.participantId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A user cannot schedule a session with themselves");
        }
        User participant = userRepository.findById(request.participantId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Participant not found"));
        if (!Boolean.TRUE.equals(participant.getIsActive())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Participant not found");
        }
        var connection = connectionRepository.findPairForUpdate(organizer.getUserId(), participant.getUserId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                "Sessions can only be scheduled with an accepted connection"));
        if (connection.getStatus() != ConnectionStatus.ACCEPTED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Sessions can only be scheduled with an accepted connection");
        }
        Skill skill = skillRepository.findById(request.skillId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Skill not found"));
        validateSchedule(request.scheduledDate(), request.startTime(), request.durationMinutes());

        OffsetDateTime now = OffsetDateTime.now();
        ExchangeSession session = new ExchangeSession();
        session.setOrganizer(organizer);
        session.setParticipant(participant);
        session.setSkill(skill);
        session.setExchangeType(request.exchangeType());
        session.setTitle(request.title().trim());
        session.setDescription(request.description());
        session.setScheduledDate(request.scheduledDate());
        session.setStartTime(request.startTime());
        session.setDurationMinutes(request.durationMinutes());
        session.setMeetingPlatform(request.meetingPlatform());
        session.setMeetingLink(request.meetingLink());
        session.setContactInformation(request.contactInformation());
        session.setStatus(ExchangeSessionStatus.SCHEDULED);
        session.setCreatedAt(now);
        session.setUpdatedAt(now);
        ExchangeSession saved = sessionRepository.saveAndFlush(session);
        for (SessionTopicRequest topicRequest : safeTopics(request.topics())) {
            topicRepository.save(toTopic(saved, topicRequest));
        }
        activityEventService.record(participant.getUserId(), organizer,
            ActivityEventService.EXCHANGE_SESSION_CREATED, "EXCHANGE_SESSION", saved.getSessionId(),
            "A new exchange session was scheduled with you.");
        return ExchangeSessionResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<ExchangeSessionResponse> listMine(String period, String statusFilter) {
        Long userId = currentUserService.getCurrentUser().getUserId();
        LocalDateTime now = LocalDateTime.now();
        String normalizedPeriod = period == null || period.isBlank() ? null : period.trim().toLowerCase(java.util.Locale.ROOT);
        if (normalizedPeriod != null && !normalizedPeriod.equals("upcoming") && !normalizedPeriod.equals("past")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Period must be upcoming or past");
        }
        ExchangeSessionStatus status = parseStatus(statusFilter);
        List<ExchangeSession> sessions = sessionRepository.findAllForUserFiltered(userId, status,
            normalizedPeriod, now.toLocalDate(), now.toLocalTime());
        return sessions.stream().map(ExchangeSessionResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<ExchangeSessionResponse> listMinePage(String period, String statusFilter,
                                                               String exchangeTypeFilter, String search, Pageable pageable) {
        String normalizedPeriod = period == null || period.isBlank() ? null : period.trim().toLowerCase(java.util.Locale.ROOT);
        if (normalizedPeriod != null && !normalizedPeriod.equals("upcoming") && !normalizedPeriod.equals("past")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Period must be upcoming or past");
        }
        ExchangeSessionStatus status = parseStatus(statusFilter);
        ExchangeType exchangeType = null;
        if (exchangeTypeFilter != null && !exchangeTypeFilter.isBlank()) {
            try {
                exchangeType = ExchangeType.valueOf(exchangeTypeFilter.trim().toUpperCase(java.util.Locale.ROOT));
            } catch (IllegalArgumentException exception) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Exchange type is invalid");
            }
        }
        String term = search == null || search.isBlank() ? null : search.trim();
        LocalDateTime now = LocalDateTime.now();
        Page<ExchangeSession> sessions = sessionRepository.findPageForUser(
            currentUserService.getCurrentUser().getUserId(), status, exchangeType, normalizedPeriod,
            now.toLocalDate(), now.toLocalTime(), term, pageable);
        return PageResponse.from(sessions, sessions.getContent().stream().map(ExchangeSessionResponse::from).toList());
    }

    @Transactional(readOnly = true)
    public ExchangeSessionResponse get(Long sessionId) {
        return ExchangeSessionResponse.from(findAccessible(sessionId));
    }

    @Transactional
    public ExchangeSessionResponse update(Long sessionId, ExchangeSessionUpdateRequest request) {
        ExchangeSession session = findAccessible(sessionId);
        Long userId = currentUserService.getCurrentUser().getUserId();
        if (!session.getOrganizer().getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the session organizer can update session details");
        }
        ensureEditable(session);
        if (isEmptyUpdate(request)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "At least one session field must be provided");
        }
        if (request.skillId() != null) {
            session.setSkill(skillRepository.findById(request.skillId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Skill not found")));
        }
        if (request.exchangeType() != null) session.setExchangeType(request.exchangeType());
        if (request.title() != null) session.setTitle(request.title().trim());
        if (request.description() != null) session.setDescription(request.description());
        LocalDateTime current = sessionDateTime(session);
        var date = request.scheduledDate() == null ? current.toLocalDate() : request.scheduledDate();
        var time = request.startTime() == null ? current.toLocalTime() : request.startTime();
        var duration = request.durationMinutes() == null ? session.getDurationMinutes() : request.durationMinutes();
        validateSchedule(date, time, duration);
        session.setScheduledDate(date);
        session.setStartTime(time);
        session.setDurationMinutes(duration);
        if (request.meetingPlatform() != null) session.setMeetingPlatform(request.meetingPlatform());
        if (request.meetingLink() != null) session.setMeetingLink(request.meetingLink());
        if (request.contactInformation() != null) session.setContactInformation(request.contactInformation());
        session.setUpdatedAt(OffsetDateTime.now());
        return ExchangeSessionResponse.from(sessionRepository.save(session));
    }

    @Transactional
    public ExchangeSessionResponse cancel(Long sessionId) {
        ExchangeSession session = findAccessible(sessionId);
        User actor = currentUserService.getCurrentUser();
        if (!CANCELLABLE_STATUSES.contains(session.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This session cannot be cancelled in its current status");
        }
        session.setStatus(ExchangeSessionStatus.CANCELLED);
        session.setUpdatedAt(OffsetDateTime.now());
        ExchangeSession saved = sessionRepository.save(session);
        activityEventService.record(otherParticipantId(session, actor.getUserId()), actor,
            ActivityEventService.EXCHANGE_SESSION_CANCELLED, "EXCHANGE_SESSION", sessionId,
            "An exchange session with you was cancelled.");
        return ExchangeSessionResponse.from(saved);
    }

    @Transactional
    public ExchangeSessionResponse complete(Long sessionId) {
        ExchangeSession session = findAccessible(sessionId);
        User actor = currentUserService.getCurrentUser();
        if (!COMPLETABLE_STATUSES.contains(session.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This session cannot be completed in its current status");
        }
        if (sessionDateTime(session).plusMinutes(session.getDurationMinutes()).isAfter(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A session can only be completed after its scheduled end time");
        }
        OffsetDateTime now = OffsetDateTime.now();
        session.setStatus(ExchangeSessionStatus.COMPLETED);
        session.setCompletedAt(now);
        session.setUpdatedAt(now);
        ExchangeSession saved = sessionRepository.save(session);
        activityEventService.record(otherParticipantId(session, actor.getUserId()), actor,
            ActivityEventService.EXCHANGE_SESSION_COMPLETED, "EXCHANGE_SESSION", sessionId,
            "An exchange session with you was completed.");
        return ExchangeSessionResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<SessionTopicResponse> listTopics(Long sessionId) {
        findAccessible(sessionId);
        return topicRepository.findAllBySession_SessionIdOrderByDisplayOrderAscTopicIdAsc(sessionId)
            .stream().map(SessionTopicResponse::from).toList();
    }

    @Transactional
    public SessionTopicResponse addTopic(Long sessionId, SessionTopicRequest request) {
        ExchangeSession session = findAccessible(sessionId);
        ensureEditable(session);
        return SessionTopicResponse.from(topicRepository.save(toTopic(session, request)));
    }

    @Transactional
    public SessionTopicResponse updateTopic(Long sessionId, Long topicId, SessionTopicRequest request) {
        ExchangeSession session = findAccessible(sessionId);
        ensureEditable(session);
        SessionTopic topic = topicRepository.findByTopicIdAndSession_SessionId(topicId, sessionId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session topic not found"));
        topic.setTopicName(request.topicName().trim());
        if (request.displayOrder() != null) topic.setDisplayOrder(request.displayOrder());
        return SessionTopicResponse.from(topicRepository.save(topic));
    }

    @Transactional
    public void deleteTopic(Long sessionId, Long topicId) {
        ExchangeSession session = findAccessible(sessionId);
        ensureEditable(session);
        SessionTopic topic = topicRepository.findByTopicIdAndSession_SessionId(topicId, sessionId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session topic not found"));
        topicRepository.delete(topic);
    }

    private ExchangeSession findAccessible(Long sessionId) {
        Long userId = currentUserService.getCurrentUser().getUserId();
        return sessionRepository.findAccessible(sessionId, userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));
    }

    private void validateSchedule(java.time.LocalDate date, java.time.LocalTime time, Integer duration) {
        if (duration == null || !ALLOWED_DURATIONS.contains(duration)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Duration must be 30, 45, 60, or 90 minutes");
        }
        if (date == null || time == null || !LocalDateTime.of(date, time).isAfter(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Scheduled date and time must be in the future");
        }
    }

    private void ensureEditable(ExchangeSession session) {
        if (session.getStatus() == ExchangeSessionStatus.CANCELLED
                || session.getStatus() == ExchangeSessionStatus.COMPLETED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cancelled or completed sessions cannot be edited");
        }
    }

    private LocalDateTime sessionDateTime(ExchangeSession session) {
        return LocalDateTime.of(session.getScheduledDate(), session.getStartTime());
    }

    private Long otherParticipantId(ExchangeSession session, Long actorId) {
        return session.getOrganizer().getUserId().equals(actorId)
            ? session.getParticipant().getUserId() : session.getOrganizer().getUserId();
    }

    private SessionTopic toTopic(ExchangeSession session, SessionTopicRequest request) {
        SessionTopic topic = new SessionTopic();
        topic.setSession(session);
        topic.setTopicName(request.topicName().trim());
        topic.setDisplayOrder(request.displayOrder() == null ? 1 : request.displayOrder());
        return topic;
    }

    private List<SessionTopicRequest> safeTopics(List<SessionTopicRequest> topics) {
        return topics == null ? List.of() : topics;
    }

    private boolean isEmptyUpdate(ExchangeSessionUpdateRequest request) {
        return request.skillId() == null && request.exchangeType() == null && request.title() == null
            && request.description() == null && request.scheduledDate() == null && request.startTime() == null
            && request.durationMinutes() == null && request.meetingPlatform() == null
            && request.meetingLink() == null && request.contactInformation() == null;
    }

    private ExchangeSessionStatus parseStatus(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            return ExchangeSessionStatus.valueOf(value.trim().toUpperCase(java.util.Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Status is invalid");
        }
    }
}
