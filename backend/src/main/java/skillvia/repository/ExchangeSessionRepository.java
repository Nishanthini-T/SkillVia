package skillvia.repository;

import java.util.List;
import java.util.Optional;
import java.time.LocalDate;
import java.time.LocalTime;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import skillvia.entity.ExchangeSession;
import skillvia.entity.ExchangeSessionStatus;
import skillvia.entity.ExchangeType;

public interface ExchangeSessionRepository extends JpaRepository<ExchangeSession, Long> {
    @Query("select count(s) from ExchangeSession s where s.status = :status "
        + "and (s.organizer.userId = :userId or s.participant.userId = :userId)")
    long countByOwnerAndStatus(@Param("userId") Long userId, @Param("status") ExchangeSessionStatus status);

    @Query("select count(s) from ExchangeSession s where (s.organizer.userId = :userId or s.participant.userId = :userId) "
        + "and s.status in (skillvia.entity.ExchangeSessionStatus.SCHEDULED, skillvia.entity.ExchangeSessionStatus.CONFIRMED, "
        + "skillvia.entity.ExchangeSessionStatus.IN_PROGRESS, skillvia.entity.ExchangeSessionStatus.RESCHEDULED) "
        + "and s.scheduledDate >= :today and (s.scheduledDate > :today or s.startTime >= :nowTime)")
    long countUpcomingForUser(@Param("userId") Long userId, @Param("today") LocalDate today,
                              @Param("nowTime") LocalTime nowTime);
    @Query("select s from ExchangeSession s join fetch s.organizer join fetch s.participant join fetch s.skill "
        + "where (s.organizer.userId = :userId or s.participant.userId = :userId) "
        + "and (:status is null or s.status = :status) "
        + "and (:period is null or (:period = 'upcoming' and (s.scheduledDate > :today or "
        + "(s.scheduledDate = :today and s.startTime >= :nowTime))) or "
        + "(:period = 'past' and (s.scheduledDate < :today or "
        + "(s.scheduledDate = :today and s.startTime < :nowTime)))) "
        + "order by case when :period is null and (s.scheduledDate > :today or "
        + "(s.scheduledDate = :today and s.startTime >= :nowTime)) then 0 "
        + "when :period is null then 1 else 0 end asc, "
        + "case when :period is null and (s.scheduledDate > :today or "
        + "(s.scheduledDate = :today and s.startTime >= :nowTime)) then s.scheduledDate end asc, "
        + "case when :period is null and (s.scheduledDate > :today or "
        + "(s.scheduledDate = :today and s.startTime >= :nowTime)) then s.startTime end asc, "
        + "case when :period is null and (s.scheduledDate < :today or "
        + "(s.scheduledDate = :today and s.startTime < :nowTime)) then s.scheduledDate end desc, "
        + "case when :period is null and (s.scheduledDate < :today or "
        + "(s.scheduledDate = :today and s.startTime < :nowTime)) then s.startTime end desc, "
        + "case when :period = 'upcoming' then s.scheduledDate end asc, "
        + "case when :period = 'upcoming' then s.startTime end asc, "
        + "case when :period = 'past' then s.scheduledDate end desc, "
        + "case when :period = 'past' then s.startTime end desc, s.sessionId asc")
    List<ExchangeSession> findAllForUserFiltered(@Param("userId") Long userId,
                                                 @Param("status") ExchangeSessionStatus status,
                                                 @Param("period") String period,
                                                 @Param("today") LocalDate today,
                                                 @Param("nowTime") LocalTime nowTime);

    @EntityGraph(attributePaths = {"organizer", "participant", "skill"})
    @Query("select s from ExchangeSession s where (s.organizer.userId = :userId or s.participant.userId = :userId) "
        + "and (:status is null or s.status = :status) "
        + "and (:exchangeType is null or s.exchangeType = :exchangeType) "
        + "and (:period is null or (:period = 'upcoming' and (s.scheduledDate > :today or "
        + "(s.scheduledDate = :today and s.startTime >= :nowTime))) or "
        + "(:period = 'past' and (s.scheduledDate < :today or "
        + "(s.scheduledDate = :today and s.startTime < :nowTime)))) "
        + "and (:search is null or lower(s.title) like lower(concat('%', cast(:search as string), '%')) "
        + "or lower(s.skill.skillName) like lower(concat('%', cast(:search as string), '%')))" )
    Page<ExchangeSession> findPageForUser(@Param("userId") Long userId,
                                         @Param("status") ExchangeSessionStatus status,
                                         @Param("exchangeType") ExchangeType exchangeType,
                                         @Param("period") String period,
                                         @Param("today") LocalDate today,
                                         @Param("nowTime") LocalTime nowTime,
                                         @Param("search") String search,
                                         Pageable pageable);

    @Query("select s from ExchangeSession s join fetch s.organizer join fetch s.participant join fetch s.skill " +
        "where s.sessionId = :sessionId and (s.organizer.userId = :userId or s.participant.userId = :userId)")
    Optional<ExchangeSession> findAccessible(@Param("sessionId") Long sessionId, @Param("userId") Long userId);
}

