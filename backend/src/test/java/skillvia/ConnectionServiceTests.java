package skillvia;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import skillvia.dto.ConnectionRequestCreateRequest;
import skillvia.entity.Connection;
import skillvia.entity.ConnectionStatus;
import skillvia.entity.User;
import skillvia.repository.ConnectionRepository;
import skillvia.repository.UserRepository;
import skillvia.service.ConnectionService;
import skillvia.service.CurrentUserService;
import skillvia.service.ActivityEventService;

class ConnectionServiceTests {
    private ConnectionRepository connections;
    private UserRepository users;
    private CurrentUserService currentUser;
    private ConnectionService service;
    private User alice;
    private User bob;

    @BeforeEach
    void setUp() {
        connections = mock(ConnectionRepository.class);
        users = mock(UserRepository.class);
        currentUser = mock(CurrentUserService.class);
        alice = user(1L, "alice@example.com", "Alice");
        bob = user(2L, "bob@example.com", "Bob");
        when(currentUser.getCurrentUser()).thenReturn(alice);
        when(users.findById(2L)).thenReturn(Optional.of(bob));
        when(connections.save(any(Connection.class))).thenAnswer(invocation -> invocation.getArgument(0));
        service = new ConnectionService(connections, users, currentUser, mock(ActivityEventService.class));
    }

    @Test
    void sendsPendingRequestWithAuthenticatedSenderAndSafeUserDetails() {
        when(connections.findPairForUpdate(1L, 2L)).thenReturn(Optional.empty());
        when(connections.saveAndFlush(any(Connection.class))).thenAnswer(invocation -> {
            Connection c = invocation.getArgument(0);
            c.setConnectionId(9L);
            return c;
        });

        var response = service.sendRequest(new ConnectionRequestCreateRequest(2L, "Let's learn together"));

        assertEquals(9L, response.connectionId());
        assertEquals(ConnectionStatus.PENDING, response.status());
        assertEquals(1L, response.sender().userId());
        assertEquals("Alice", response.sender().fullName());
        assertEquals(2L, response.receiver().userId());
        assertEquals("Let's learn together", response.requestMessage());
        var saved = org.mockito.ArgumentCaptor.forClass(Connection.class);
        verify(connections).saveAndFlush(saved.capture());
        assertSame(alice, saved.getValue().getSender());
        assertSame(bob, saved.getValue().getReceiver());
        assertNotNull(saved.getValue().getRequestedAt());
    }

    @Test
    void rejectsSelfRequestAndUnknownReceiver() {
        assertEquals(400, status(() -> service.sendRequest(new ConnectionRequestCreateRequest(1L, null))));
        when(users.findById(99L)).thenReturn(Optional.empty());
        assertEquals(404, status(() -> service.sendRequest(new ConnectionRequestCreateRequest(99L, null))));
        verify(connections, never()).save(any());
    }

    @Test
    void rejectsDuplicatePendingOrAcceptedPairInEitherDirection() {
        Connection existing = connection(ConnectionStatus.PENDING);
        when(connections.findPairForUpdate(1L, 2L)).thenReturn(Optional.of(existing));
        assertEquals(409, status(() -> service.sendRequest(new ConnectionRequestCreateRequest(2L, null))));
        existing.setStatus(ConnectionStatus.ACCEPTED);
        assertEquals(409, status(() -> service.sendRequest(new ConnectionRequestCreateRequest(2L, null))));
        verify(connections, never()).save(any());
    }

    @Test
    void reusesDeclinedCancelledAndRemovedRowsResettingState() {
        for (ConnectionStatus terminal : List.of(ConnectionStatus.DECLINED,
                ConnectionStatus.CANCELLED, ConnectionStatus.REMOVED)) {
            Connection existing = connection(terminal);
            existing.setRespondedAt(OffsetDateTime.now());
            existing.setConnectedAt(OffsetDateTime.now());
            when(connections.findPairForUpdate(1L, 2L)).thenReturn(Optional.of(existing));
            var response = service.sendRequest(new ConnectionRequestCreateRequest(2L, "Again"));
            assertEquals(ConnectionStatus.PENDING, response.status());
            assertNull(existing.getRespondedAt());
            assertNull(existing.getConnectedAt());
            assertEquals("Again", existing.getRequestMessage());
        }
    }

    @Test
    void receiverCanAcceptOrRejectAndInvalidTransitionsConflict() {
        when(currentUser.getCurrentUser()).thenReturn(bob);
        Connection request = connection(ConnectionStatus.PENDING);
        when(connections.findByIdForUpdate(10L)).thenReturn(Optional.of(request));
        var accepted = service.accept(10L);
        assertEquals(ConnectionStatus.ACCEPTED, accepted.status());
        assertNotNull(accepted.connectedAt());
        assertNotNull(accepted.respondedAt());
        assertEquals(409, status(() -> service.accept(10L)));

        Connection rejected = connection(ConnectionStatus.PENDING);
        when(connections.findByIdForUpdate(11L)).thenReturn(Optional.of(rejected));
        assertEquals(ConnectionStatus.DECLINED, service.reject(11L).status());
        assertNotNull(rejected.getRespondedAt());
    }

    @Test
    void onlyReceiverCanAcceptOrRejectAndOnlySenderCanCancel() {
        Connection request = connection(ConnectionStatus.PENDING);
        User charlie = user(3L, "charlie@example.com", "Charlie");
        when(currentUser.getCurrentUser()).thenReturn(charlie);
        when(connections.findByIdForUpdate(20L)).thenReturn(Optional.of(request));
        assertEquals(404, status(() -> service.accept(20L)));
        assertEquals(404, status(() -> service.reject(20L)));
        assertEquals(404, status(() -> service.cancel(20L)));
        verify(connections, never()).save(any());
    }

    @Test
    void senderCanCancelPendingOnlyAndParticipantCanRemoveAcceptedOnly() {
        Connection request = connection(ConnectionStatus.PENDING);
        when(connections.findByIdForUpdate(30L)).thenReturn(Optional.of(request));
        service.cancel(30L);
        assertEquals(ConnectionStatus.CANCELLED, request.getStatus());
        assertNotNull(request.getRespondedAt());
        assertEquals(409, status(() -> service.cancel(30L)));

        Connection accepted = connection(ConnectionStatus.ACCEPTED);
        when(connections.findByIdForUpdate(31L)).thenReturn(Optional.of(accepted));
        service.remove(31L);
        assertEquals(ConnectionStatus.REMOVED, accepted.getStatus());
        assertEquals(404, status(() -> service.remove(99L)));
    }

    @Test
    void receivedSentAndAcceptedListsUseCurrentUserAndOnlyRequestedStatus() {
        when(connections.findReceived(1L, ConnectionStatus.PENDING)).thenReturn(List.of(connection(ConnectionStatus.PENDING)));
        when(connections.findSent(1L, ConnectionStatus.PENDING)).thenReturn(List.of(connection(ConnectionStatus.PENDING)));
        when(connections.findConnections(1L, ConnectionStatus.ACCEPTED)).thenReturn(List.of(connection(ConnectionStatus.ACCEPTED)));
        assertEquals(1, service.receivedRequests().size());
        assertEquals(1, service.sentRequests().size());
        assertEquals(1, service.acceptedConnections().size());
        verify(connections).findReceived(1L, ConnectionStatus.PENDING);
        verify(connections).findSent(1L, ConnectionStatus.PENDING);
        verify(connections).findConnections(1L, ConnectionStatus.ACCEPTED);
    }

    private int status(Runnable action) {
        return assertThrows(ResponseStatusException.class, action::run).getStatusCode().value();
    }

    private Connection connection(ConnectionStatus status) {
        Connection c = new Connection();
        c.setConnectionId(10L);
        c.setSender(alice);
        c.setReceiver(bob);
        c.setStatus(status);
        c.setRequestedAt(OffsetDateTime.now());
        return c;
    }

    private User user(Long id, String email, String name) {
        User user = new User();
        user.setUserId(id);
        user.setEmail(email);
        user.setFullName(name);
        user.setUserCode("u" + id);
        user.setParticipationType("BOTH");
        user.setIsActive(true);
        return user;
    }
}
