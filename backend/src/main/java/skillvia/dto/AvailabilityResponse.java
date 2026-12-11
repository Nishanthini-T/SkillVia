package skillvia.dto;

import java.time.DayOfWeek;
import java.time.LocalTime;
import skillvia.entity.AvailabilityStatus;
import skillvia.entity.UserAvailability;

public record AvailabilityResponse(Long availabilityId, DayOfWeek availableDay, LocalTime startTime,
                                   LocalTime endTime, AvailabilityStatus availabilityStatus) {
    public static AvailabilityResponse from(UserAvailability availability) {
        return new AvailabilityResponse(availability.getAvailabilityId(), availability.getAvailableDay(),
            availability.getStartTime(), availability.getEndTime(), availability.getAvailabilityStatus());
    }
}
