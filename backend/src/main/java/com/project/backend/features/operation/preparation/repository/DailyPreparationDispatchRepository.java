package com.project.backend.features.operation.preparation.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.project.backend.features.operation.preparation.entity.DailyPreparationDispatch;

public interface DailyPreparationDispatchRepository
        extends JpaRepository<DailyPreparationDispatch, Long> {

    List<DailyPreparationDispatch> findByPreparationIdAndDeletedAtIsNullOrderByCustomerNameAscSiteNameAscIdAsc(
            Long preparationId
    );

    Optional<DailyPreparationDispatch> findByIdAndDeletedAtIsNull(Long id);

    Optional<DailyPreparationDispatch> findByPreparationIdAndCustomerSiteIdAndDeletedAtIsNull(
            Long preparationId,
            Long customerSiteId
    );

    /**
     * 同日・同現場の論理削除済み配車を含めて取得する。
     *
     * <p>配車レコードには tenant_id / preparation_id / customer_site_id の
     * 一意制約があるため、再配置時は新規INSERTではなく既存行を復元する。</p>
     */
    @Query(value = """
            SELECT *
            FROM daily_preparation_dispatches
            WHERE tenant_id = :tenantId
              AND preparation_id = :preparationId
              AND customer_site_id = :customerSiteId
            LIMIT 1
            """, nativeQuery = true)
    Optional<DailyPreparationDispatch> findIncludingDeleted(
            @Param("tenantId") String tenantId,
            @Param("preparationId") Long preparationId,
            @Param("customerSiteId") Long customerSiteId
    );

    boolean existsByPreparationIdAndCustomerSiteIdAndDeletedAtIsNull(
            Long preparationId,
            Long customerSiteId
    );

    boolean existsByPreparationIdAndCustomerSiteIdAndIdNotAndDeletedAtIsNull(
            Long preparationId,
            Long customerSiteId,
            Long id
    );

    boolean existsByCustomerIdAndDeletedAtIsNull(Long customerId);

    boolean existsByCustomerSiteIdAndDeletedAtIsNull(Long customerSiteId);
}
