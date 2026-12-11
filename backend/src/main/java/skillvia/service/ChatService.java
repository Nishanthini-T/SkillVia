package skillvia.service;

import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import skillvia.dto.ChatUserResponse;
import skillvia.dto.ConversationSummaryProjection;
import skillvia.dto.ConversationSummaryResponse;
import skillvia.dto.MessagePageResponse;
import skillvia.dto.MessageResponse;
import skillvia.dto.OpenConversationRequest;
import skillvia.dto.SendMessageRequest;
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

@Service
public class ChatService {
    private final ConversationRepository conversationRepository;
    private final ConversationParticipantRepository participantRepository;
    private final MessageRepository messageRepository;
    private final ConnectionRepository connectionRepository;
    private final UserRepository userRepository;
    private final CurrentUserService currentUserService;
    private final ActivityEventService activityEventService;

    public ChatService(ConversationRepository conversationRepository,
                       ConversationParticipantRepository participantRepository,
                       MessageRepository messageRepository,
                       ConnectionRepository connectionRepository,
                       UserRepository userRepository,
                       CurrentUserService currentUserService,
                       ActivityEventService activityEventService) {
        this.conversationRepository = conversationRepository;
        this.participantRepository = participantRepository;
        this.messageRepository = messageRepository;
        this.connectionRepository = connectionRepository;
        this.userRepository = userRepository;
        this.currentUserService = currentUserService;
        this.activityEventService = activityEventService;
    }

    @Transactional(readOnly = true)
    public List<ConversationSummaryResponse> listConversations() {
        Long userId = currentUserService.getCurrentUser().getUserId();
        return conversationRepository.findSummariesForUser(userId, null).stream()
            .map(ConversationSummaryResponse::from).toList();
    }

    @Transactional
    public OpenConversationResult openConversation(OpenConversationRequest request) {
        User currentUser = currentUserService.getCurrentUser();
        if (currentUser.getUserId().equals(request.otherUserId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot open a conversation with yourself");
        }
        User otherUser = userRepository.findById(request.otherUserId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        requireActive(otherUser);
        requireAcceptedConnection(currentUser.getUserId(), otherUser.getUserId());

        Long user1Id = Math.min(currentUser.getUserId(), otherUser.getUserId());
        Long user2Id = Math.max(currentUser.getUserId(), otherUser.getUserId());
        Conversation conversation = conversationRepository.findByUser1_UserIdAndUser2_UserId(user1Id, user2Id)
            .orElse(null);
        boolean created = conversation == null;
        if (created) {
            OffsetDateTime now = OffsetDateTime.now();
            conversation = new Conversation();
            conversation.setUser1(currentUser.getUserId().equals(user1Id) ? currentUser : otherUser);
            conversation.setUser2(currentUser.getUserId().equals(user2Id) ? currentUser : otherUser);
            conversation.setCreatedAt(now);
            conversation.setUpdatedAt(now);
            conversation = conversationRepository.saveAndFlush(conversation);
            participantRepository.saveAllAndFlush(List.of(
                participant(conversation, currentUser, now), participant(conversation, otherUser, now)));
        }
        ConversationSummaryResponse summary = findSummary(currentUser.getUserId(), conversation.getConversationId());
        return new OpenConversationResult(summary, created);
    }

    @Transactional(readOnly = true)
    public MessagePageResponse getMessages(Long conversationId, int page, int size) {
        findParticipant(conversationId);
        Page<MessageResponse> messages = messageRepository.findAllByConversation_ConversationId(conversationId,
                PageRequest.of(page, size, Sort.by(Sort.Order.asc("sentAt"), Sort.Order.asc("messageId"))))
            .map(MessageResponse::from);
        return MessagePageResponse.from(messages);
    }

    @Transactional
    public MessageResponse sendMessage(Long conversationId, SendMessageRequest request) {
        ConversationParticipant participant = findParticipant(conversationId);
        User sender = participant.getUser();
        Conversation conversation = participant.getConversation();
        User otherUser = conversation.getUser1().getUserId().equals(sender.getUserId())
            ? conversation.getUser2() : conversation.getUser1();
        requireActive(otherUser);
        requireAcceptedConnection(sender.getUserId(), otherUser.getUserId());

        OffsetDateTime now = OffsetDateTime.now();
        Message message = new Message();
        message.setConversation(conversation);
        message.setSender(sender);
        message.setMessageText(request.messageText().trim());
        message.setSentAt(now);
        message.setIsDeleted(false);
        Message saved = messageRepository.saveAndFlush(message);
        conversation.setUpdatedAt(now);
        conversationRepository.save(conversation);
        activityEventService.record(otherUser.getUserId(), sender, ActivityEventService.NEW_MESSAGE_RECEIVED,
            "MESSAGE", saved.getMessageId(), "You received a new message.");
        return MessageResponse.from(saved);
    }

    @Transactional
    public void markRead(Long conversationId) {
        ConversationParticipant participant = findParticipantForUpdate(conversationId);
        participant.setLastReadAt(OffsetDateTime.now());
        participantRepository.save(participant);
    }

    @Transactional
    public void pin(Long conversationId, boolean pinned) {
        ConversationParticipant participant = findParticipantForUpdate(conversationId);
        participant.setIsPinned(pinned);
        participantRepository.save(participant);
    }

    private ConversationParticipant findParticipant(Long conversationId) {
        Long userId = currentUserService.getCurrentUser().getUserId();
        return participantRepository.findByConversation_ConversationIdAndUser_UserId(conversationId, userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Conversation not found"));
    }

    private ConversationParticipant findParticipantForUpdate(Long conversationId) {
        Long userId = currentUserService.getCurrentUser().getUserId();
        return participantRepository.findForUserAndConversationForUpdate(conversationId, userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Conversation not found"));
    }

    private void requireAcceptedConnection(Long firstUserId, Long secondUserId) {
        var connection = connectionRepository.findPairForUpdate(firstUserId, secondUserId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                "An active accepted connection is required to chat"));
        if (connection.getStatus() != ConnectionStatus.ACCEPTED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "An active accepted connection is required to chat");
        }
    }

    private void requireActive(User user) {
        if (!Boolean.TRUE.equals(user.getIsActive())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found");
        }
    }

    private ConversationParticipant participant(Conversation conversation, User user, OffsetDateTime now) {
        ConversationParticipant participant = new ConversationParticipant();
        participant.setConversation(conversation);
        participant.setUser(user);
        participant.setIsPinned(false);
        participant.setLastReadAt(now);
        participant.setJoinedAt(now);
        return participant;
    }

    private ConversationSummaryResponse findSummary(Long userId, Long conversationId) {
        ConversationSummaryProjection projection = conversationRepository
            .findSummariesForUser(userId, conversationId).stream().findFirst()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Conversation not found"));
        return ConversationSummaryResponse.from(projection);
    }

    public record OpenConversationResult(ConversationSummaryResponse conversation, boolean created) {}
}
