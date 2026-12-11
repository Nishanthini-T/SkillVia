package skillvia.service;

import java.time.OffsetDateTime;
import java.util.List;
import java.math.BigDecimal;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.JpaSort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import skillvia.dto.ConnectionRequestCreateRequest;
import skillvia.dto.ConnectionResponse;
import skillvia.dto.ConnectionFilterOptionsResponse;
import skillvia.dto.PageResponse;
import skillvia.entity.Connection;
import skillvia.entity.ConnectionStatus;
import skillvia.entity.AvailabilityStatus;
import skillvia.entity.User;
import skillvia.repository.ConnectionRepository;
import skillvia.repository.UserRepository;

@Service
public class ConnectionService {
    private final ConnectionRepository connectionRepository;
    private final UserRepository userRepository;
    private final CurrentUserService currentUserService;
    private final ActivityEventService activityEventService;

    public ConnectionService(ConnectionRepository connectionRepository, UserRepository userRepository,
                             CurrentUserService currentUserService, ActivityEventService activityEventService) {
        this.connectionRepository = connectionRepository;
        this.userRepository = userRepository;
        this.currentUserService = currentUserService;
        this.activityEventService = activityEventService;
    }

    @Transactional
    public ConnectionResponse sendRequest(ConnectionRequestCreateRequest request) {
        User sender = currentUserService.getCurrentUser();
        if (sender.getUserId().equals(request.receiverUserId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot send a connection request to yourself");
        }
        User receiver = userRepository.findById(request.receiverUserId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Receiver not found"));
        if (!Boolean.TRUE.equals(receiver.getIsActive())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Receiver not found");
        }
        Connection connection = connectionRepository.findPairForUpdate(sender.getUserId(), receiver.getUserId())
            .orElse(null);
        OffsetDateTime now = OffsetDateTime.now();
        if (connection != null) {
            if (connection.getStatus() == ConnectionStatus.PENDING || connection.getStatus() == ConnectionStatus.ACCEPTED) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "A pending request or connection already exists");
            }
            connection.setSender(sender);
            connection.setReceiver(receiver);
            connection.setStatus(ConnectionStatus.PENDING);
            connection.setRequestMessage(request.requestMessage());
            connection.setRequestedAt(now);
            connection.setRespondedAt(null);
            connection.setConnectedAt(null);
            Connection saved = connectionRepository.save(connection);
            activityEventService.record(receiver.getUserId(), sender, ActivityEventService.CONNECTION_REQUEST_SENT,
                "CONNECTION", saved.getConnectionId(), "You received a connection request.");
            return ConnectionResponse.from(saved);
        }
        connection = new Connection();
        connection.setSender(sender);
        connection.setReceiver(receiver);
        connection.setStatus(ConnectionStatus.PENDING);
        connection.setRequestMessage(request.requestMessage());
        connection.setRequestedAt(now);
        Connection saved;
        try {
            saved = connectionRepository.saveAndFlush(connection);
        } catch (DataIntegrityViolationException exception) {
            // The unique unordered-pair index is the final arbiter for simultaneous first requests.
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A request or connection already exists");
        }
        activityEventService.record(receiver.getUserId(), sender, ActivityEventService.CONNECTION_REQUEST_SENT,
            "CONNECTION", saved.getConnectionId(), "You received a connection request.");
        return ConnectionResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<ConnectionResponse> receivedRequests() {
        return connectionRepository.findReceived(currentUserService.getCurrentUser().getUserId(), ConnectionStatus.PENDING)
            .stream().map(ConnectionResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<ConnectionResponse> receivedRequestsPage(String statusValue, String search, Pageable pageable) {
        ConnectionStatus status = parseListStatus(statusValue, ConnectionStatus.PENDING);
        Page<Connection> page = connectionRepository.findReceivedPage(currentUserService.getCurrentUser().getUserId(),
            status, cleanSearch(search), pageable);
        return PageResponse.from(page, page.getContent().stream().map(ConnectionResponse::from).toList());
    }

    @Transactional(readOnly = true)
    public List<ConnectionResponse> sentRequests() {
        return connectionRepository.findSent(currentUserService.getCurrentUser().getUserId(), ConnectionStatus.PENDING)
            .stream().map(ConnectionResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<ConnectionResponse> sentRequestsPage(String statusValue, String search, Pageable pageable) {
        ConnectionStatus status = parseListStatus(statusValue, ConnectionStatus.PENDING);
        Page<Connection> page = connectionRepository.findSentPage(currentUserService.getCurrentUser().getUserId(),
            status, cleanSearch(search), pageable);
        return PageResponse.from(page, page.getContent().stream().map(ConnectionResponse::from).toList());
    }

    @Transactional
    public ConnectionResponse accept(Long id) {
        User actor = currentUserService.getCurrentUser();
        Long userId = actor.getUserId();
        Connection connection = findForUpdate(id);
        requireReceiver(connection, userId);
        requireStatus(connection, ConnectionStatus.PENDING, "Only pending requests can be accepted");
        OffsetDateTime now = OffsetDateTime.now();
        connection.setStatus(ConnectionStatus.ACCEPTED);
        connection.setRespondedAt(now);
        connection.setConnectedAt(now);
        Connection saved = connectionRepository.save(connection);
        activityEventService.record(connection.getSender().getUserId(), actor,
            ActivityEventService.CONNECTION_REQUEST_ACCEPTED, "CONNECTION", connection.getConnectionId(),
            "Your connection request was accepted.");
        return ConnectionResponse.from(saved);
    }

    @Transactional
    public ConnectionResponse reject(Long id) {
        User actor = currentUserService.getCurrentUser();
        Long userId = actor.getUserId();
        Connection connection = findForUpdate(id);
        requireReceiver(connection, userId);
        requireStatus(connection, ConnectionStatus.PENDING, "Only pending requests can be rejected");
        connection.setStatus(ConnectionStatus.DECLINED);
        connection.setRespondedAt(OffsetDateTime.now());
        Connection saved = connectionRepository.save(connection);
        activityEventService.record(connection.getSender().getUserId(), actor,
            ActivityEventService.CONNECTION_REQUEST_DECLINED, "CONNECTION", connection.getConnectionId(),
            "Your connection request was declined.");
        return ConnectionResponse.from(saved);
    }

    @Transactional
    public void cancel(Long id) {
        Long userId = currentUserService.getCurrentUser().getUserId();
        Connection connection = findForUpdate(id);
        if (!connection.getSender().getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Connection request not found");
        }
        requireStatus(connection, ConnectionStatus.PENDING, "Only pending requests can be cancelled");
        connection.setStatus(ConnectionStatus.CANCELLED);
        connection.setRespondedAt(OffsetDateTime.now());
        connectionRepository.save(connection);
    }

    @Transactional(readOnly = true)
    public List<ConnectionResponse> acceptedConnections() {
        return connectionRepository.findConnections(currentUserService.getCurrentUser().getUserId(), ConnectionStatus.ACCEPTED)
            .stream().map(ConnectionResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<ConnectionResponse> acceptedConnectionsPage(String statusValue, String search,
            String college, String department, String category, String skill, String availabilityValue,
            BigDecimal minimumRating, Pageable pageable) {
        if (minimumRating != null && (minimumRating.compareTo(BigDecimal.ONE) < 0
                || minimumRating.compareTo(BigDecimal.valueOf(5)) > 0)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Minimum rating must be between 1 and 5");
        }
        ConnectionStatus status = parseListStatus(statusValue, ConnectionStatus.ACCEPTED);
        if (pageable.getSort().getOrderFor("peerName") != null) {
            Sort databaseSort = pageable.getSort().stream()
                .map(order -> order.getProperty().equals("peerName")
                    ? JpaSort.unsafe(order.getDirection(),
                        "lower(case when c.sender.userId = :userId then c.receiver.fullName else c.sender.fullName end)")
                    : Sort.by(order))
                .reduce(Sort.unsorted(), Sort::and);
            pageable = PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), databaseSort);
        }
        Page<Connection> page = connectionRepository.findConnectionsPage(currentUserService.getCurrentUser().getUserId(),
            status, cleanSearch(search), cleanSearch(college), cleanSearch(department), cleanSearch(category),
            cleanSearch(skill), parseAvailability(availabilityValue), minimumRating, pageable);
        return PageResponse.from(page, page.getContent().stream().map(ConnectionResponse::from).toList());
    }

    @Transactional(readOnly = true)
    public ConnectionFilterOptionsResponse acceptedConnectionFilterOptions() {
        Long userId = currentUserService.getCurrentUser().getUserId();
        return new ConnectionFilterOptionsResponse(
            connectionRepository.acceptedSkillCategories(userId, ConnectionStatus.ACCEPTED),
            connectionRepository.acceptedSkillNames(userId, ConnectionStatus.ACCEPTED),
            connectionRepository.acceptedColleges(userId, ConnectionStatus.ACCEPTED),
            connectionRepository.acceptedDepartments(userId, ConnectionStatus.ACCEPTED),
            connectionRepository.acceptedAvailabilityStatuses(userId, ConnectionStatus.ACCEPTED)
                .stream().map(Enum::name).toList(),
            List.of("3", "4", "5"));
    }

    private ConnectionStatus parseListStatus(String value, ConnectionStatus fallback) {
        if (value == null || value.isBlank()) return fallback;
        try {
            return ConnectionStatus.valueOf(value.trim().toUpperCase(java.util.Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Status is invalid");
        }
    }

    private String cleanSearch(String value) { return value == null || value.isBlank() ? null : value.trim(); }

    private AvailabilityStatus parseAvailability(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            return AvailabilityStatus.valueOf(value.trim().toUpperCase(java.util.Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Availability filter is invalid");
        }
    }

    @Transactional
    public void remove(Long id) {
        User actor = currentUserService.getCurrentUser();
        Long userId = actor.getUserId();
        Connection connection = findForUpdate(id);
        if (!connection.getSender().getUserId().equals(userId)
                && !connection.getReceiver().getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Connection not found");
        }
        requireStatus(connection, ConnectionStatus.ACCEPTED, "Only accepted connections can be removed");
        connection.setStatus(ConnectionStatus.REMOVED);
        connection.setRespondedAt(OffsetDateTime.now());
        connectionRepository.save(connection);
        Long recipientId = connection.getSender().getUserId().equals(userId)
            ? connection.getReceiver().getUserId() : connection.getSender().getUserId();
        activityEventService.record(recipientId, actor, ActivityEventService.CONNECTION_REMOVED,
            "CONNECTION", connection.getConnectionId(), "Your connection was removed.");
    }

    private Connection findForUpdate(Long id) {
        return connectionRepository.findByIdForUpdate(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Connection not found"));
    }

    private void requireReceiver(Connection connection, Long userId) {
        if (!connection.getReceiver().getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Connection request not found");
        }
    }

    private void requireStatus(Connection connection, ConnectionStatus expected, String message) {
        if (connection.getStatus() != expected) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, message);
        }
    }
}
