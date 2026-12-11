package skillvia.dto;

import java.time.DayOfWeek;
import java.time.LocalTime;
import jakarta.validation.constraints.NotNull;
import skillvia.entity.AvailabilityStatus;

public record AvailabilityCreateRequest(
    @NotNull(message = "Available day is required") DayOfWeek availableDay,
    @NotNull(message = "Start time is required") LocalTime startTime,
    @NotNull(message = "End time is required") LocalTime endTime,
    AvailabilityStatus availabilityStatus
) {}
