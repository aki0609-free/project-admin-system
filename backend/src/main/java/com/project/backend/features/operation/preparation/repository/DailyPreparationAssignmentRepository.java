package com.project.backend.features.operation.preparation.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.project.backend.features.operation.preparation.entity.DailyPreparationAssignment;

public interface DailyPreparationAssignmentRepository
        extends JpaRepository<DailyPreparationAssignment, Long> {

    List<DailyPreparationAssignment> findByPreparationIdAndDeletedAtIsNullOrderByEmployeeCodeAscIdAsc(
            Long preparationId
    );

    Optional<DailyPreparationAssignment> findByIdAndDeletedAtIsNull(Long id);

    @Query(value = """
            SELECT *
            FROM daily_preparation_assignments
            WHERE tenant_id = :tenantId
              AND preparation_id = :preparationId
              AND employee_id = :employeeId
            """, nativeQuery = true)
    Optional<DailyPreparationAssignment> findIncludingDeleted(
            @Param("tenantId") String tenantId,
            @Param("preparationId") Long preparationId,
            @Param("employeeId") Long employeeId
    );

    Optional<DailyPreparationAssignment> findByPreparationIdAndEmployeeIdAndDeletedAtIsNull(
            Long preparationId,
            Long employeeId
    );

    boolean existsByPreparationIdAndEmployeeIdAndIdNotAndDeletedAtIsNull(
            Long preparationId,
            Long employeeId,
            Long id
    );

    boolean existsByEmployeeIdAndDeletedAtIsNull(Long employeeId);

    boolean existsByCustomerIdAndDeletedAtIsNull(Long customerId);

    boolean existsByCustomerSiteIdAndDeletedAtIsNull(Long customerSiteId);
}
