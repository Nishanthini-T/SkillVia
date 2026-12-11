package skillvia.dto;

import java.util.List;
import org.springframework.data.domain.Page;

public record MessagePageResponse(List<MessageResponse> content, int page, int size,
                                 long totalElements, int totalPages, boolean first, boolean last) {
    public static MessagePageResponse from(Page<MessageResponse> page) {
        return new MessagePageResponse(page.getContent(), page.getNumber(), page.getSize(),
            page.getTotalElements(), page.getTotalPages(), page.isFirst(), page.isLast());
    }
}
