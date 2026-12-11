package skillvia.dto;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import skillvia.entity.ExchangeSession;
import skillvia.entity.ExchangeSessionStatus;
import skillvia.entity.ExchangeType;

public record ExchangeSessionResponse(
    Long sessionId,
    SessionUserResponse organizer,
    SessionUserResponse participant,
    SessionSkillResponse skill,
    ExchangeType exchangeType,
    String title,
    String description,
    LocalDate scheduledDate,
    LocalTime startTime,
    Integer durationMinutes,
    String meetingPlatform,
    String meetingLink,
    String contactInformation,
    ExchangeSessionStatus status,
    OffsetDateTime createdAt,
    OffsetDateTime updatedAt,
    OffsetDateTime completedAt
) {
    public static ExchangeSessionResponse from(ExchangeSession session) {
        return new ExchangeSessionResponse(session.getSessionId(),
            SessionUserResponse.from(session.getOrganizer()), SessionUserResponse.from(session.getParticipant()),
            SessionSkillResponse.from(session.getSkill()), session.getExchangeType(), session.getTitle(),
            session.getDescription(), session.getScheduledDate(), session.getStartTime(),
            session.getDurationMinutes(), session.getMeetingPlatform(), session.getMeetingLink(),
            session.getContactInformation(), session.getStatus(), session.getCreatedAt(),
            session.getUpdatedAt(), session.getCompletedAt());
    }
}
