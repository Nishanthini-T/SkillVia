package skillvia;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.time.OffsetDateTime;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.web.server.ResponseStatusException;
import skillvia.dto.ConversationSummaryProjection;
import skillvia.dto.OpenConversationRequest;
import skillvia.dto.SendMessageRequest;
import skillvia.entity.Connection;
import skillvia.entity.ConnectionStatus;
import skillvia.entity.Conversation;
import skillvia.entity.ConversationParticipant;
import skillvia.entity.Message;
import skillvia.entity.User;
import skillvia.repository.ConnectionRepository;
import skillvia.repository.ConversationParticipantRepository;
import skillvia.repository.ConversationRepository;
import skillvia.repository.MessageRepository;
import skillvia.repository.UserRepository;
import skillvia.service.ChatService;
import skillvia.service.CurrentUserService;
import skillvia.service.ActivityEventService;

class ChatServiceTests {
    private ConversationRepository conversations;
    private ConversationParticipantRepository participants;
    private MessageRepository messages;
    private ConnectionRepository connections;
    private UserRepository users;
    private CurrentUserService currentUser;
    private ChatService service;
    private User me;
    private User other;
    private Conversation conversation;
    private ConversationParticipant myParticipant;

    @BeforeEach
    void setUp() {
        conversations = mock(ConversationRepository.class);
        participants = mock(ConversationParticipantRepository.class);
        messages = mock(MessageRepository.class);
        connections = mock(ConnectionRepository.class);
        users = mock(UserRepository.class);
        currentUser = mock(CurrentUserService.class);
        me = user(10L, true);
        other = user(4L, true);
        conversation = conversation(40L, other, me);
        myParticipant = participant(conversation, me);
        when(currentUser.getCurrentUser()).thenReturn(me);
        when(users.findById(4L)).thenReturn(Optional.of(other));
        when(connections.findPairForUpdate(10L, 4L)).thenReturn(Optional.of(connection(ConnectionStatus.ACCEPTED)));
        when(participants.findByConversation_ConversationIdAndUser_UserId(40L, 10L))
            .thenReturn(Optional.of(myParticipant));
        when(participants.findForUserAndConversationForUpdate(40L, 10L)).thenReturn(Optional.of(myParticipant));
        when(conversations.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(messages.saveAndFlush(any())).thenAnswer(invocation -> {
            Message saved = invocation.getArgument(0);
            saved.setMessageId(60L);
            return saved;
        });
        service = new ChatService(conversations, participants, messages, connections, users, currentUser,
            mock(ActivityEventService.class));
    }

    @Test
    @SuppressWarnings({"unchecked", "rawtypes"})
    void createsCanonicalConversationAndBothParticipantRowsWhenAccepted() {
        when(conversations.findByUser1_UserIdAndUser2_UserId(4L, 10L)).thenReturn(Optional.empty());
        when(conversations.saveAndFlush(any())).thenAnswer(invocation -> {
            Conversation saved = invocation.getArgument(0);
            saved.setConversationId(40L);
            return saved;
        });
        var summary = projection(40L, 4L);
        when(conversations.findSummariesForUser(10L, 40L)).thenReturn(List.of(summary));

        var result = service.openConversation(new OpenConversationRequest(4L));

        assertTrue(result.created());
        assertEquals(40L, result.conversation().conversationId());
        assertEquals(4L, result.conversation().otherParticipant().userId());
        var saved = org.mockito.ArgumentCaptor.forClass(Conversation.class);
        verify(conversations).saveAndFlush(saved.capture());
        assertEquals(4L, saved.getValue().getUser1().getUserId());
        assertEquals(10L, saved.getValue().getUser2().getUserId());
        var memberRows = org.mockito.ArgumentCaptor.forClass(List.class);
        verify(participants).saveAllAndFlush(memberRows.capture());
        assertEquals(2, memberRows.getValue().size());
    }

    @Test
    void reusesExistingConversationAndRejectsSelfOrNonAcceptedConnection() {
        when(conversations.findByUser1_UserIdAndUser2_UserId(4L, 10L)).thenReturn(Optional.of(conversation));
        var summary = projection(40L, 4L);
        when(conversations.findSummariesForUser(10L, 40L)).thenReturn(List.of(summary));
        assertFalse(service.openConversation(new OpenConversationRequest(4L)).created());
        verify(conversations, never()).saveAndFlush(any());

        assertStatus(400, () -> service.openConversation(new OpenConversationRequest(10L)));
        when(connections.findPairForUpdate(10L, 4L)).thenReturn(Optional.of(connection(ConnectionStatus.PENDING)));
        assertStatus(409, () -> service.openConversation(new OpenConversationRequest(4L)));
    }

    @Test
    void sendsOnlyAuthenticatedUserMessagesAndRequiresMembershipAndAcceptedConnection() {
        var sent = service.sendMessage(40L, new SendMessageRequest("  Hello there  "));
        assertEquals(60L, sent.messageId());
        assertEquals(10L, sent.sender().userId());
        assertEquals("Hello there", sent.messageText());
        assertEquals(40L, sent.conversationId());
        verify(conversations).save(conversation);

        when(connections.findPairForUpdate(10L, 4L)).thenReturn(Optional.empty());
        assertStatus(409, () -> service.sendMessage(40L, new SendMessageRequest("Blocked")));
        when(participants.findByConversation_ConversationIdAndUser_UserId(99L, 10L)).thenReturn(Optional.empty());
        assertStatus(404, () -> service.sendMessage(99L, new SendMessageRequest("No access")));
    }

    @Test
    void historyUsesStableAscendingPagingAndDeletedMessagesHaveOnlyPlaceholderText() {
        Message deleted = new Message();
        deleted.setMessageId(12L);
        deleted.setConversation(conversation);
        deleted.setSender(other);
        deleted.setMessageText("private original content");
        deleted.setSentAt(OffsetDateTime.now());
        deleted.setIsDeleted(true);
        when(messages.findAllByConversation_ConversationId(eq(40L), any())).thenReturn(new PageImpl<>(List.of(deleted),
            PageRequest.of(0, 1, Sort.by(Sort.Order.asc("sentAt"), Sort.Order.asc("messageId"))), 2));

        var result = service.getMessages(40L, 0, 1);
        assertEquals(2L, result.totalElements());
        assertEquals("[deleted message]", result.content().get(0).messageText());
        assertTrue(result.content().get(0).isDeleted());
        verify(messages).findAllByConversation_ConversationId(eq(40L), argThat(pageable ->
            pageable.getSort().getOrderFor("sentAt").isAscending()
                && pageable.getSort().getOrderFor("messageId").isAscending()));
        when(participants.findByConversation_ConversationIdAndUser_UserId(99L, 10L)).thenReturn(Optional.empty());
        assertStatus(404, () -> service.getMessages(99L, 0, 20));
    }

    @Test
    void readAndPinUpdatesOnlyTheAuthenticatedUsersParticipantRow() {
        service.markRead(40L);
        assertNotNull(myParticipant.getLastReadAt());
        service.pin(40L, true);
        assertTrue(myParticipant.getIsPinned());
        service.pin(40L, false);
        assertFalse(myParticipant.getIsPinned());
        verify(participants, times(3)).save(myParticipant);
        verify(participants, times(3)).findForUserAndConversationForUpdate(40L, 10L);
        when(participants.findForUserAndConversationForUpdate(99L, 10L)).thenReturn(Optional.empty());
        assertStatus(404, () -> service.pin(99L, true));
    }

    @Test
    void conversationListMapsProjectionRowsWithoutEntities() {
        var summary = projection(40L, 4L);
        when(conversations.findSummariesForUser(10L, null)).thenReturn(List.of(summary));
        var list = service.listConversations();
        assertEquals(1, list.size());
        assertEquals(3L, list.get(0).unreadCount());
        assertFalse(list.get(0).isPinned());
        assertEquals("Hi there", list.get(0).lastMessagePreview());
    }

    private ConversationSummaryProjection projection(Long id, Long otherId) {
        ConversationSummaryProjection projection = mock(ConversationSummaryProjection.class);
        when(projection.getConversationId()).thenReturn(id);
        when(projection.getOtherUserId()).thenReturn(otherId);
        when(projection.getOtherUserCode()).thenReturn("user-" + otherId);
        when(projection.getOtherFullName()).thenReturn("Other user");
        when(projection.getLastMessagePreview()).thenReturn("Hi there");
        when(projection.getUnreadCount()).thenReturn(3L);
        when(projection.getIsPinned()).thenReturn(false);
        when(projection.getUpdatedAt()).thenReturn(Instant.now());
        return projection;
    }

    private Conversation conversation(Long id, User user1, User user2) {
        Conversation result = new Conversation();
        result.setConversationId(id);
        result.setUser1(user1);
        result.setUser2(user2);
        result.setCreatedAt(OffsetDateTime.now());
        result.setUpdatedAt(OffsetDateTime.now());
        return result;
    }

    private ConversationParticipant participant(Conversation conv, User user) {
        ConversationParticipant participant = new ConversationParticipant();
        participant.setConversation(conv);
        participant.setUser(user);
        participant.setIsPinned(false);
        return participant;
    }

    private Connection connection(ConnectionStatus status) {
        Connection connection = new Connection();
        connection.setStatus(status);
        return connection;
    }

    private User user(Long id, boolean active) {
        User user = new User();
        user.setUserId(id);
        user.setUserCode("u" + id);
        user.setFullName("User " + id);
        user.setEmail("user" + id + "@example.com");
        user.setParticipationType("BOTH");
        user.setIsActive(active);
        return user;
    }

    private void assertStatus(int expected, Runnable action) {
        assertEquals(expected, assertThrows(ResponseStatusException.class, action::run).getStatusCode().value());
    }
}
