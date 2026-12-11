package skillvia.dto;

import java.time.DayOfWeek;
import java.time.LocalTime;
import skillvia.entity.AvailabilityStatus;

public record AvailabilityUpdateRequest(
    DayOfWeek availableDay,
    LocalTime startTime,
    LocalTime endTime,
    AvailabilityStatus availabilityStatus
) {}
