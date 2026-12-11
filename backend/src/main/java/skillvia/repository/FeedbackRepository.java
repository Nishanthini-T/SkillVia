package skillvia.repository;

import java.util.List;
import java.time.OffsetDateTime;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import skillvia.entity.Feedback;

public interface FeedbackRepository extends JpaRepository<Feedback, Long> {
    @Query("select count(f), avg(f.overallRating) from Feedback f where f.reviewee.userId = :userId")
    List<Object[]> aggregateReceivedRatings(@Param("userId") Long userId);

    @Query("select case when f.overallRating < 1.5 then 1 when f.overallRating < 2.5 then 2 "
        + "when f.overallRating < 3.5 then 3 when f.overallRating < 4.5 then 4 else 5 end, count(f) "
        + "from Feedback f where f.reviewee.userId = :userId "
        + "group by case when f.overallRating < 1.5 then 1 when f.overallRating < 2.5 then 2 "
        + "when f.overallRating < 3.5 then 3 when f.overallRating < 4.5 then 4 else 5 end")
    List<Object[]> receivedRatingBuckets(@Param("userId") Long userId);

    @Query("select f.session.sessionId from Feedback f where f.reviewer.userId = :userId")
    List<Long> reviewedSessionIds(@Param("userId") Long userId);

    @Query("select count(f) from Feedback f where f.reviewer.userId = :userId")
    long countGivenByReviewer(@Param("userId") Long userId);

    @Query("select distinct f.session.skill.skillName from Feedback f where f.reviewee.userId = :userId order by f.session.skill.skillName")
    List<String> receivedSkillNames(@Param("userId") Long userId);

    @Query("select distinct f.session.skill.skillName from Feedback f where f.reviewer.userId = :userId order by f.session.skill.skillName")
    List<String> givenSkillNames(@Param("userId") Long userId);
    @EntityGraph(attributePaths = {"session", "reviewer", "reviewee"})
    @Query("select f from Feedback f where f.reviewer.userId = :userId "
        + "and (:rating is null or (f.overallRating >= :rating - 0.5 and f.overallRating < :rating + 0.5)) "
        + "and (cast(:skill as string) is null or lower(f.session.skill.skillName) = lower(cast(:skill as string))) "
        + "and f.createdAt >= :since "
        + "and (:search is null or lower(f.reviewee.fullName) like lower(concat('%', cast(:search as string), '%')) "
        + "or lower(f.reviewee.userCode) like lower(concat('%', cast(:search as string), '%')) "
        + "or lower(f.comments) like lower(concat('%', cast(:search as string), '%')) "
        + "or lower(f.session.title) like lower(concat('%', cast(:search as string), '%')) "
        + "or lower(f.session.skill.skillName) like lower(concat('%', cast(:search as string), '%')))" )
    Page<Feedback> findGivenPage(@Param("userId") Long userId, @Param("rating") Integer rating,
                                 @Param("skill") String skill, @Param("since") OffsetDateTime since,
                                 @Param("search") String search, Pageable pageable);

    @EntityGraph(attributePaths = {"session", "reviewer", "reviewee"})
    @Query("select f from Feedback f where f.reviewee.userId = :userId "
        + "and (:rating is null or (f.overallRating >= :rating - 0.5 and f.overallRating < :rating + 0.5)) "
        + "and (cast(:skill as string) is null or lower(f.session.skill.skillName) = lower(cast(:skill as string))) "
        + "and f.createdAt >= :since "
        + "and (:search is null or lower(f.reviewer.fullName) like lower(concat('%', cast(:search as string), '%')) "
        + "or lower(f.reviewer.userCode) like lower(concat('%', cast(:search as string), '%')) "
        + "or lower(f.comments) like lower(concat('%', cast(:search as string), '%')) "
        + "or lower(f.session.title) like lower(concat('%', cast(:search as string), '%')) "
        + "or lower(f.session.skill.skillName) like lower(concat('%', cast(:search as string), '%')))" )
    Page<Feedback> findReceivedPage(@Param("userId") Long userId, @Param("rating") Integer rating,
                                    @Param("skill") String skill, @Param("since") OffsetDateTime since,
                                    @Param("search") String search, Pageable pageable);
    boolean existsBySession_SessionIdAndReviewer_UserId(Long sessionId, Long reviewerId);

    @EntityGraph(attributePaths = {"session", "reviewer", "reviewee"})
    List<Feedback> findAllByReviewer_UserIdOrderByCreatedAtDescFeedbackIdDesc(Long reviewerId);

    @EntityGraph(attributePaths = {"session", "reviewer", "reviewee"})
    List<Feedback> findAllByReviewee_UserIdOrderByCreatedAtDescFeedbackIdDesc(Long revieweeId);
}

