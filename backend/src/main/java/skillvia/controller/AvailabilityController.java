package skillvia.controller;

import java.util.List;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import skillvia.dto.AvailabilityCreateRequest;
import skillvia.dto.AvailabilityResponse;
import skillvia.dto.AvailabilityUpdateRequest;
import skillvia.service.AvailabilityService;

@RestController
@RequestMapping("/api/availability/me")
public class AvailabilityController {
    private final AvailabilityService availabilityService;

    public AvailabilityController(AvailabilityService availabilityService) {
        this.availabilityService = availabilityService;
    }

    @GetMapping
    public List<AvailabilityResponse> getMyAvailability() {
        return availabilityService.getMyAvailability();
    }

    @PostMapping
    public ResponseEntity<AvailabilityResponse> addAvailability(
            @Valid @RequestBody AvailabilityCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(availabilityService.addAvailability(request));
    }

    @PutMapping("/{id}")
    public AvailabilityResponse updateAvailability(@PathVariable Long id,
                                                    @Valid @RequestBody AvailabilityUpdateRequest request) {
        return availabilityService.updateAvailability(id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteAvailability(@PathVariable Long id) {
        availabilityService.deleteAvailability(id);
        return ResponseEntity.noContent().build();
    }
}
