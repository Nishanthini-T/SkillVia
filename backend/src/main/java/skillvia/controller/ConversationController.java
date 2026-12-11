package skillvia.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import skillvia.dto.ConversationSummaryResponse;
import skillvia.dto.MessagePageResponse;
import skillvia.dto.MessageResponse;
import skillvia.dto.OpenConversationRequest;
import skillvia.dto.SendMessageRequest;
import skillvia.service.ChatService;

@Validated
@RestController
@RequestMapping("/api/conversations")
public class ConversationController {
    private final ChatService chatService;

    public ConversationController(ChatService chatService) {
        this.chatService = chatService;
    }

    @GetMapping
    public List<ConversationSummaryResponse> listConversations() {
        return chatService.listConversations();
    }

    @PostMapping
    public ResponseEntity<ConversationSummaryResponse> openConversation(
            @Valid @RequestBody OpenConversationRequest request) {
        ChatService.OpenConversationResult result = chatService.openConversation(request);
        return ResponseEntity.status(result.created() ? HttpStatus.CREATED : HttpStatus.OK)
            .body(result.conversation());
    }

    @GetMapping("/{conversationId}/messages")
    public MessagePageResponse getMessages(@PathVariable @Positive Long conversationId,
                                           @RequestParam(defaultValue = "0") @Min(0) int page,
                                           @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return chatService.getMessages(conversationId, page, size);
    }

    @PostMapping("/{conversationId}/messages")
    public ResponseEntity<MessageResponse> sendMessage(@PathVariable @Positive Long conversationId,
                                                        @Valid @RequestBody SendMessageRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(chatService.sendMessage(conversationId, request));
    }

    @PutMapping("/{conversationId}/read")
    public ResponseEntity<Void> markRead(@PathVariable @Positive Long conversationId) {
        chatService.markRead(conversationId);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{conversationId}/pin")
    public ResponseEntity<Void> pin(@PathVariable @Positive Long conversationId) {
        chatService.pin(conversationId, true);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{conversationId}/unpin")
    public ResponseEntity<Void> unpin(@PathVariable @Positive Long conversationId) {
        chatService.pin(conversationId, false);
        return ResponseEntity.noContent().build();
    }
}
