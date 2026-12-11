package skillvia.service;

import java.time.LocalTime;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import skillvia.dto.AvailabilityCreateRequest;
import skillvia.dto.AvailabilityResponse;
import skillvia.dto.AvailabilityUpdateRequest;
import skillvia.entity.AvailabilityStatus;
import skillvia.entity.UserAvailability;
import skillvia.repository.UserAvailabilityRepository;

@Service
public class AvailabilityService {
    private final UserAvailabilityRepository availabilityRepository;
    private final CurrentUserService currentUserService;

    public AvailabilityService(UserAvailabilityRepository availabilityRepository,
                               CurrentUserService currentUserService) {
        this.availabilityRepository = availabilityRepository;
        this.currentUserService = currentUserService;
    }

    @Transactional(readOnly = true)
    public List<AvailabilityResponse> getMyAvailability() {
        Long userId = currentUserService.getCurrentUser().getUserId();
        return availabilityRepository.findAllByUser_UserIdOrderByAvailableDayAscStartTimeAsc(userId).stream()
            .map(AvailabilityResponse::from).toList();
    }

    @Transactional
    public AvailabilityResponse addAvailability(AvailabilityCreateRequest request) {
        validateTimeRange(request.startTime(), request.endTime());
        var user = currentUserService.getCurrentUser();
        UserAvailability availability = new UserAvailability();
        availability.setUser(user);
        availability.setAvailableDay(request.availableDay());
        availability.setStartTime(request.startTime());
        availability.setEndTime(request.endTime());
        availability.setAvailabilityStatus(request.availabilityStatus() == null
            ? AvailabilityStatus.AVAILABLE : request.availabilityStatus());
        return AvailabilityResponse.from(availabilityRepository.save(availability));
    }

    @Transactional
    public AvailabilityResponse updateAvailability(Long availabilityId, AvailabilityUpdateRequest request) {
        if (request.availableDay() == null && request.startTime() == null && request.endTime() == null
                && request.availabilityStatus() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "At least one availability field is required");
        }

        Long userId = currentUserService.getCurrentUser().getUserId();
        UserAvailability availability = findOwnedAvailability(availabilityId, userId);
        LocalTime startTime = request.startTime() == null ? availability.getStartTime() : request.startTime();
        LocalTime endTime = request.endTime() == null ? availability.getEndTime() : request.endTime();
        validateTimeRange(startTime, endTime);

        if (request.availableDay() != null) {
            availability.setAvailableDay(request.availableDay());
        }
        availability.setStartTime(startTime);
        availability.setEndTime(endTime);
        if (request.availabilityStatus() != null) {
            availability.setAvailabilityStatus(request.availabilityStatus());
        }
        return AvailabilityResponse.from(availabilityRepository.save(availability));
    }

    @Transactional
    public void deleteAvailability(Long availabilityId) {
        Long userId = currentUserService.getCurrentUser().getUserId();
        availabilityRepository.delete(findOwnedAvailability(availabilityId, userId));
    }

    private UserAvailability findOwnedAvailability(Long availabilityId, Long userId) {
        return availabilityRepository.findByAvailabilityIdAndUser_UserId(availabilityId, userId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Availability record not found"));
    }

    private void validateTimeRange(LocalTime startTime, LocalTime endTime) {
        if (startTime == null || endTime == null || !endTime.isAfter(startTime)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "End time must be later than start time; overnight slots are not supported");
        }
    }
}
