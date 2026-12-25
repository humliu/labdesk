package com.labdesk.repository;

import com.labdesk.domain.WorkOrder;
import com.labdesk.domain.WorkOrderStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface WorkOrderRepository extends JpaRepository<WorkOrder, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select w from WorkOrder w where w.id = :id")
    Optional<WorkOrder> findByIdForUpdate(@Param("id") Long id);

    long countByStatusIn(Collection<WorkOrderStatus> statuses);

    long countByStatus(WorkOrderStatus status);

    @Query("""
            select w from WorkOrder w
            join fetch w.equipment e
            join fetch e.category
            join fetch w.reporter
            left join fetch w.assignee
            where (:actor is null or lower(w.reporter.username) = lower(:actor))
              and (:status is null or w.status = :status)
              and (:equipmentId is null or e.id = :equipmentId)
            order by w.createdAt desc
            """)
    List<WorkOrder> search(
            @Param("actor") String actor,
            @Param("status") WorkOrderStatus status,
            @Param("equipmentId") Long equipmentId
    );
}
