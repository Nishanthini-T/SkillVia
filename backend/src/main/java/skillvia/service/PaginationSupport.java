package skillvia.service;

import java.util.Locale;
import java.util.Set;
import java.util.Arrays;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public final class PaginationSupport {
    public static final int DEFAULT_SIZE = 20;
    public static final int MAX_SIZE = 100;

    private PaginationSupport() { }

    public static Pageable pageable(Integer page, Integer size, String sortValue, String directionValue,
                                     String defaultSort, Set<String> allowedSorts, String stableKey) {
        int pageNumber = page == null ? 0 : page;
        int pageSize = size == null ? DEFAULT_SIZE : size;
        if (pageNumber < 0) throw badRequest("Page must be zero or greater");
        if (pageSize < 1 || pageSize > MAX_SIZE) throw badRequest("Size must be between 1 and 100");

        String requestedSort = sortValue == null || sortValue.isBlank() ? defaultSort : sortValue.trim();
        List<String> sortFields = Arrays.stream(requestedSort.split(","))
            .map(String::trim).filter(field -> !field.isEmpty()).toList();
        if (sortFields.isEmpty() || sortFields.stream().anyMatch(field -> !allowedSorts.contains(field))) {
            throw badRequest("Sort field is invalid");
        }
        String direction = directionValue == null || directionValue.isBlank()
            ? "desc" : directionValue.trim().toLowerCase(Locale.ROOT);
        Sort.Direction sortDirection;
        try {
            sortDirection = Sort.Direction.fromString(direction);
        } catch (IllegalArgumentException exception) {
            throw badRequest("Sort direction must be asc or desc");
        }
        Sort sort = Sort.by(sortFields.stream().map(field -> new Sort.Order(sortDirection, field)).toList());
        if (!sortFields.contains(stableKey)) sort = sort.and(Sort.by(sortDirection, stableKey));
        return PageRequest.of(pageNumber, pageSize, sort);
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
