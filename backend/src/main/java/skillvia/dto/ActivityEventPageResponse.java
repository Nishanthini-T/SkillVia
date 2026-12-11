package skillvia.dto;

import java.util.List;
import org.springframework.data.domain.Page;

public record ActivityEventPageResponse(List<ActivityEventResponse> content, int page, int size,
                                        long totalElements, int totalPages, boolean first, boolean last) {
    public static ActivityEventPageResponse from(Page<ActivityEventResponse> events) {
        return new ActivityEventPageResponse(events.getContent(), events.getNumber(), events.getSize(),
            events.getTotalElements(), events.getTotalPages(), events.isFirst(), events.isLast());
    }
}
