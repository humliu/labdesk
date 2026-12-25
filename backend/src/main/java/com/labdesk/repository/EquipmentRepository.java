package com.labdesk.repository;

import com.labdesk.domain.Equipment;
import com.labdesk.domain.EquipmentStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface EquipmentRepository extends JpaRepository<Equipment, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from Equipment e where e.id = :id")
    Optional<Equipment> findByIdForUpdate(@Param("id") Long id);

    boolean existsByAssetCodeIgnoreCase(String assetCode);

    boolean existsByAssetCodeIgnoreCaseAndIdNot(String assetCode, Long id);

    long countByOperationalStatus(EquipmentStatus status);

    @Query("""
            select e from Equipment e
            join fetch e.category c
            where (:status is null or e.operationalStatus = :status)
              and (:categoryId is null or c.id = :categoryId)
              and (:keyword is null
                   or lower(e.name) like lower(concat('%', :keyword, '%'))
                   or lower(e.assetCode) like lower(concat('%', :keyword, '%'))
                   or lower(e.location) like lower(concat('%', :keyword, '%'))
                   or lower(e.brandModel) like lower(concat('%', :keyword, '%')))
            order by e.name asc
            """)
    List<Equipment> search(
            @Param("status") EquipmentStatus status,
            @Param("categoryId") Long categoryId,
            @Param("keyword") String keyword
    );

    @Query("select e from Equipment e join fetch e.category order by e.name asc")
    List<Equipment> findAllWithCategory();
}
