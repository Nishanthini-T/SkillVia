package skillvia.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalTime;
import skillvia.entity.ExchangeType;

/** Null fields are left unchanged; status, organizer, and participant are intentionally absent. */
public record ExchangeSessionUpdateRequest(
    @Positive(message = "Skill ID must be positive") Long skillId,
    ExchangeType exchangeType,
    @NotBlank(message = "Title cannot be blank") @Size(max = 150, message = "Title must be at most 150 characters") String title,
    String description,
    LocalDate scheduledDate,
    LocalTime startTime,
    @Min(30) @Max(90) Integer durationMinutes,
    @Size(max = 50, message = "Meeting platform must be at most 50 characters") String meetingPlatform,
    String meetingLink,
    @Size(max = 150, message = "Contact information must be at most 150 characters") String contactInformation
) {}
