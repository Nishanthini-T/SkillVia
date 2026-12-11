package skillvia.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.util.List;
import java.math.BigDecimal;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import skillvia.dto.ConnectionRequestCreateRequest;
import skillvia.dto.ConnectionResponse;
import skillvia.dto.ConnectionFilterOptionsResponse;
import skillvia.service.ConnectionService;
import skillvia.service.PaginationSupport;

@Validated
@RestController
@RequestMapping("/api/connections")
public class ConnectionController {
    private final ConnectionService connectionService;

    public ConnectionController(ConnectionService connectionService) {
        this.connectionService = connectionService;
    }

    @PostMapping("/requests")
    public ResponseEntity<ConnectionResponse> sendRequest(@Valid @RequestBody ConnectionRequestCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(connectionService.sendRequest(request));
    }

    @GetMapping("/requests/received")
    public Object received(@org.springframework.web.bind.annotation.RequestParam(required = false) String status,
                           @org.springframework.web.bind.annotation.RequestParam(required = false) String search,
                           @org.springframework.web.bind.annotation.RequestParam(required = false) Integer page,
                           @org.springframework.web.bind.annotation.RequestParam(required = false) Integer size,
                           @org.springframework.web.bind.annotation.RequestParam(required = false) String sort,
                           @org.springframework.web.bind.annotation.RequestParam(required = false) String direction) {
        Pageable pageable = PaginationSupport.pageable(page, size, sort, direction, "requestedAt",
            Set.of("requestedAt", "respondedAt", "connectedAt", "connectionId"), "connectionId");
        return connectionService.receivedRequestsPage(status, search, pageable);
    }

    @GetMapping("/requests/sent")
    public Object sent(@org.springframework.web.bind.annotation.RequestParam(required = false) String status,
                       @org.springframework.web.bind.annotation.RequestParam(required = false) String search,
                       @org.springframework.web.bind.annotation.RequestParam(required = false) Integer page,
                       @org.springframework.web.bind.annotation.RequestParam(required = false) Integer size,
                       @org.springframework.web.bind.annotation.RequestParam(required = false) String sort,
                       @org.springframework.web.bind.annotation.RequestParam(required = false) String direction) {
        Pageable pageable = PaginationSupport.pageable(page, size, sort, direction, "requestedAt",
            Set.of("requestedAt", "respondedAt", "connectedAt", "connectionId"), "connectionId");
        return connectionService.sentRequestsPage(status, search, pageable);
    }

    @PutMapping("/requests/{connectionId}/accept")
    public ConnectionResponse accept(@PathVariable @Positive Long connectionId) {
        return connectionService.accept(connectionId);
    }

    @PutMapping("/requests/{connectionId}/reject")
    public ConnectionResponse reject(@PathVariable @Positive Long connectionId) {
        return connectionService.reject(connectionId);
    }

    @DeleteMapping("/requests/{connectionId}")
    public ResponseEntity<Void> cancel(@PathVariable @Positive Long connectionId) {
        connectionService.cancel(connectionId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping
    public Object connections(@org.springframework.web.bind.annotation.RequestParam(required = false) String status,
                              @org.springframework.web.bind.annotation.RequestParam(required = false) String search,
                              @org.springframework.web.bind.annotation.RequestParam(required = false) String college,
                              @org.springframework.web.bind.annotation.RequestParam(required = false) String department,
                              @org.springframework.web.bind.annotation.RequestParam(required = false) String category,
                              @org.springframework.web.bind.annotation.RequestParam(required = false) String skill,
                              @org.springframework.web.bind.annotation.RequestParam(required = false) String availability,
                              @org.springframework.web.bind.annotation.RequestParam(required = false) BigDecimal minimumRating,
                              @org.springframework.web.bind.annotation.RequestParam(required = false) Integer page,
                              @org.springframework.web.bind.annotation.RequestParam(required = false) Integer size,
                              @org.springframework.web.bind.annotation.RequestParam(required = false) String sort,
                              @org.springframework.web.bind.annotation.RequestParam(required = false) String direction) {
        Pageable pageable = PaginationSupport.pageable(page, size, sort, direction, "connectedAt",
            Set.of("requestedAt", "respondedAt", "connectedAt", "connectionId", "peerName"), "connectionId");
        return connectionService.acceptedConnectionsPage(status, search, college, department, category, skill,
            availability, minimumRating, pageable);
    }

    @GetMapping("/filter-options")
    public ConnectionFilterOptionsResponse filterOptions() {
        return connectionService.acceptedConnectionFilterOptions();
    }

    @DeleteMapping("/{connectionId}")
    public ResponseEntity<Void> remove(@PathVariable @Positive Long connectionId) {
        connectionService.remove(connectionId);
        return ResponseEntity.noContent().build();
    }
}
