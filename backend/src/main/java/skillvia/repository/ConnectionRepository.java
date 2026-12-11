package skillvia.repository;

import java.util.List;
import java.util.Optional;
import java.math.BigDecimal;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import skillvia.entity.Connection;
import skillvia.entity.ConnectionStatus;

public interface ConnectionRepository extends JpaRepository<Connection, Long> {
    @Query("select distinct p.college from Profile p where p.college is not null and p.user.userId in "
        + "(select case when c.sender.userId = :userId then c.receiver.userId else c.sender.userId end from Connection c "
        + "where (c.sender.userId = :userId or c.receiver.userId = :userId) and c.status = :status) order by p.college")
    List<String> acceptedColleges(@Param("userId") Long userId, @Param("status") ConnectionStatus status);

    @Query("select distinct p.department from Profile p where p.department is not null and p.user.userId in "
        + "(select case when c.sender.userId = :userId then c.receiver.userId else c.sender.userId end from Connection c "
        + "where (c.sender.userId = :userId or c.receiver.userId = :userId) and c.status = :status) order by p.department")
    List<String> acceptedDepartments(@Param("userId") Long userId, @Param("status") ConnectionStatus status);

    @Query("select distinct sc.categoryName from UserSkill us join us.skill s join s.category sc where us.user.userId in "
        + "(select case when c.sender.userId = :userId then c.receiver.userId else c.sender.userId end from Connection c "
        + "where (c.sender.userId = :userId or c.receiver.userId = :userId) and c.status = :status) order by sc.categoryName")
    List<String> acceptedSkillCategories(@Param("userId") Long userId, @Param("status") ConnectionStatus status);

    @Query("select distinct s.skillName from UserSkill us join us.skill s where us.user.userId in "
        + "(select case when c.sender.userId = :userId then c.receiver.userId else c.sender.userId end from Connection c "
        + "where (c.sender.userId = :userId or c.receiver.userId = :userId) and c.status = :status) order by s.skillName")
    List<String> acceptedSkillNames(@Param("userId") Long userId, @Param("status") ConnectionStatus status);

    @Query("select distinct a.availabilityStatus from UserAvailability a where a.user.userId in "
        + "(select case when c.sender.userId = :userId then c.receiver.userId else c.sender.userId end from Connection c "
        + "where (c.sender.userId = :userId or c.receiver.userId = :userId) and c.status = :status) "
        + "and a.availabilityStatus is not null order by a.availabilityStatus")
    List<skillvia.entity.AvailabilityStatus> acceptedAvailabilityStatuses(@Param("userId") Long userId,
                                                                           @Param("status") ConnectionStatus status);
    @Query("select count(c) from Connection c where c.status = :status "
        + "and (c.sender.userId = :userId or c.receiver.userId = :userId)")
    long countByOwnerAndStatus(@Param("userId") Long userId, @Param("status") ConnectionStatus status);
    @EntityGraph(attributePaths = {"sender", "receiver"})
    @Query("select c from Connection c where c.receiver.userId = :userId and c.status = :status "
        + "and (:search is null or lower(c.sender.fullName) like lower(concat('%', cast(:search as string), '%')) "
        + "or lower(c.sender.userCode) like lower(concat('%', cast(:search as string), '%')) "
        + "or lower(c.requestMessage) like lower(concat('%', cast(:search as string), '%')))" )
    Page<Connection> findReceivedPage(@Param("userId") Long userId, @Param("status") ConnectionStatus status,
                                      @Param("search") String search, Pageable pageable);

    @EntityGraph(attributePaths = {"sender", "receiver"})
    @Query("select c from Connection c where c.sender.userId = :userId and c.status = :status "
        + "and (:search is null or lower(c.receiver.fullName) like lower(concat('%', cast(:search as string), '%')) "
        + "or lower(c.receiver.userCode) like lower(concat('%', cast(:search as string), '%')) "
        + "or lower(c.requestMessage) like lower(concat('%', cast(:search as string), '%')))" )
    Page<Connection> findSentPage(@Param("userId") Long userId, @Param("status") ConnectionStatus status,
                                  @Param("search") String search, Pageable pageable);

    @EntityGraph(attributePaths = {"sender", "receiver"})
    @Query("select c from Connection c where (c.sender.userId = :userId or c.receiver.userId = :userId) "
        + "and c.status = :status and (:search is null or "
        + "(c.sender.userId <> :userId and (lower(c.sender.fullName) like lower(concat('%', cast(:search as string), '%')) "
        + "or lower(c.sender.userCode) like lower(concat('%', cast(:search as string), '%')))) or "
        + "(c.receiver.userId <> :userId and (lower(c.receiver.fullName) like lower(concat('%', cast(:search as string), '%')) "
        + "or lower(c.receiver.userCode) like lower(concat('%', cast(:search as string), '%'))))) "
        + "and (:college is null or exists (select p.profileId from Profile p where p.user.userId = "
        + "case when c.sender.userId = :userId then c.receiver.userId else c.sender.userId end "
        + "and lower(p.college) = lower(cast(:college as string)))) "
        + "and (:department is null or exists (select p.profileId from Profile p where p.user.userId = "
        + "case when c.sender.userId = :userId then c.receiver.userId else c.sender.userId end "
        + "and lower(p.department) = lower(cast(:department as string)))) "
        + "and (:category is null or exists (select us.userSkillId from UserSkill us where us.user.userId = "
        + "case when c.sender.userId = :userId then c.receiver.userId else c.sender.userId end "
        + "and lower(us.skill.category.categoryName) = lower(cast(:category as string)))) "
        + "and (:skill is null or exists (select us.userSkillId from UserSkill us where us.user.userId = "
        + "case when c.sender.userId = :userId then c.receiver.userId else c.sender.userId end "
        + "and lower(us.skill.skillName) = lower(cast(:skill as string)))) "
        + "and (:availability is null or exists (select a.availabilityId from UserAvailability a where a.user.userId = "
        + "case when c.sender.userId = :userId then c.receiver.userId else c.sender.userId end and a.availabilityStatus = :availability)) "
        + "and (:minimumRating is null or (select avg(f.overallRating) from Feedback f where f.reviewee.userId = "
        + "case when c.sender.userId = :userId then c.receiver.userId else c.sender.userId end) >= :minimumRating)" )
    Page<Connection> findConnectionsPage(@Param("userId") Long userId, @Param("status") ConnectionStatus status,
                                         @Param("search") String search, @Param("college") String college,
                                         @Param("department") String department, @Param("category") String category,
                                         @Param("skill") String skill,
                                         @Param("availability") skillvia.entity.AvailabilityStatus availability,
                                         @Param("minimumRating") BigDecimal minimumRating, Pageable pageable);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Connection c where (c.sender.userId = :first and c.receiver.userId = :second) " +
        "or (c.sender.userId = :second and c.receiver.userId = :first)")
    Optional<Connection> findPairForUpdate(@Param("first") Long first, @Param("second") Long second);

    @Query("select c from Connection c where ((c.sender.userId = :first and c.receiver.userId = :second) " +
        "or (c.sender.userId = :second and c.receiver.userId = :first)) and c.status = :status")
    Optional<Connection> findPairByStatus(@Param("first") Long first, @Param("second") Long second,
                                          @Param("status") ConnectionStatus status);

    @Query("select c from Connection c join fetch c.sender join fetch c.receiver " +
        "where c.receiver.userId = :userId and c.status = :status order by c.requestedAt desc")
    List<Connection> findReceived(@Param("userId") Long userId, @Param("status") ConnectionStatus status);

    @Query("select c from Connection c join fetch c.sender join fetch c.receiver " +
        "where c.sender.userId = :userId and c.status = :status order by c.requestedAt desc")
    List<Connection> findSent(@Param("userId") Long userId, @Param("status") ConnectionStatus status);

    @Query("select c from Connection c join fetch c.sender join fetch c.receiver " +
        "where (c.sender.userId = :userId or c.receiver.userId = :userId) and c.status = :status " +
        "order by c.connectedAt desc")
    List<Connection> findConnections(@Param("userId") Long userId, @Param("status") ConnectionStatus status);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Connection c where c.connectionId = :id")
    Optional<Connection> findByIdForUpdate(@Param("id") Long id);
}

