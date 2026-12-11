package skillvia.dto;

import java.util.List;
import org.springframework.data.domain.Page;

/** Stable page envelope returned by paginated list APIs. */
public record PageResponse<T>(List<T> content, int page, int size, long totalElements, int totalPages,
                              boolean first, boolean last, boolean hasNext, boolean hasPrevious) {
    public static <S, T> PageResponse<T> from(Page<S> page, List<T> content) {
        return new PageResponse<>(List.copyOf(content), page.getNumber(), page.getSize(),
            page.getTotalElements(), page.getTotalPages(), page.isFirst(), page.isLast(),
            page.hasNext(), page.hasPrevious());
    }
}
