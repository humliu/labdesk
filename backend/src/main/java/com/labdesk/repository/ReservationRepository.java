package com.labdesk.repository;

import com.labdesk.domain.Reservation;
import com.labdesk.domain.ReservationStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ReservationRepository extends JpaRepository<Reservation, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Reservation r where r.id = :id")
    Optional<Reservation> findByIdForUpdate(@Param("id") Long id);

    @Query("""
            select count(r) > 0 from Reservation r
            where r.equipment.id = :equipmentId
              and r.status in :statuses
              and r.startTime < :endTime
              and r.endTime > :startTime
              and (:excludeId is null or r.id <> :excludeId)
            """)
    boolean hasOverlap(
            @Param("equipmentId") Long equipmentId,
            @Param("startTime") LocalDateTime startTime,
            @Param("endTime") LocalDateTime endTime,
            @Param("statuses") Collection<ReservationStatus> statuses,
            @Param("excludeId") Long excludeId
    );

    long countByEquipmentIdAndStatusIn(Long equipmentId, Collection<ReservationStatus> statuses);

    long countByStatus(ReservationStatus status);

    long countByStatusAndEndTimeBefore(ReservationStatus status, LocalDateTime endTime);

    @Query("""
            select r from Reservation r
            join fetch r.applicant
            join fetch r.equipment e
            join fetch e.category
            left join fetch r.reviewer
            left join fetch r.checkedOutBy
            left join fetch r.returnedBy
            where (:actor is null or lower(r.applicant.username) = lower(:actor))
              and (:status is null or r.status = :status)
              and (:equipmentId is null or e.id = :equipmentId)
              and (:fromTime is null or r.endTime > :fromTime)
              and (:toTime is null or r.startTime < :toTime)
            order by r.startTime desc
            """)
    List<Reservation> search(
            @Param("actor") String actor,
            @Param("status") ReservationStatus status,
            @Param("equipmentId") Long equipmentId,
            @Param("fromTime") LocalDateTime fromTime,
            @Param("toTime") LocalDateTime toTime
    );

    @Query("""
            select r from Reservation r
            join fetch r.applicant
            join fetch r.equipment e
            join fetch e.category
            left join fetch r.reviewer
            left join fetch r.checkedOutBy
            left join fetch r.returnedBy
            where r.equipment.id = :equipmentId
              and r.status in :statuses
              and r.startTime < :toTime
              and r.endTime > :fromTime
            order by r.startTime asc
            """)
    List<Reservation> findActiveInWindow(
            @Param("equipmentId") Long equipmentId,
            @Param("fromTime") LocalDateTime fromTime,
            @Param("toTime") LocalDateTime toTime,
            @Param("statuses") Collection<ReservationStatus> statuses
    );

    @Query("""
            select r from Reservation r
            join fetch r.applicant
            join fetch r.equipment e
            join fetch e.category
            where r.startTime >= :fromTime
            order by r.startTime asc
            """)
    List<Reservation> findSince(@Param("fromTime") LocalDateTime fromTime);
}
