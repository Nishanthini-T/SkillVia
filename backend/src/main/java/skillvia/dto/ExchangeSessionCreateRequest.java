package skillvia.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import skillvia.entity.ExchangeType;

public record ExchangeSessionCreateRequest(
    @NotNull(message = "Participant ID is required") @Positive(message = "Participant ID must be positive") Long participantId,
    @NotNull(message = "Skill ID is required") @Positive(message = "Skill ID must be positive") Long skillId,
    @NotNull(message = "Exchange type is required") ExchangeType exchangeType,
    @NotBlank(message = "Title is required") @Size(max = 150, message = "Title must be at most 150 characters") String title,
    String description,
    @NotNull(message = "Scheduled date is required") LocalDate scheduledDate,
    @NotNull(message = "Start time is required") LocalTime startTime,
    @NotNull(message = "Duration is required") @Min(30) @Max(90) Integer durationMinutes,
    @Size(max = 50, message = "Meeting platform must be at most 50 characters") String meetingPlatform,
    String meetingLink,
    @Size(max = 150, message = "Contact information must be at most 150 characters") String contactInformation,
    List<@Valid SessionTopicRequest> topics
) {}
