package com.project.backend.features.operation.monthly.service;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.YearMonth;
import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import com.project.backend.app.tenant.context.TenantContext;
import com.project.backend.features.operation.monthly.dto.MonthlyPaymentDetailResponse;
import com.project.backend.features.operation.monthly.utils.MonthlyOperationDateUtil;

import lombok.RequiredArgsConstructor;

/**
 * 月次管理の明細タブ向けに、締め前を含む最新の月次給与計算結果を取得する。
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class MonthlyPaymentDetailService {

    private static final String DETAIL_SQL = """
            SELECT
                source.employee_id,
                source.employee_code,
                source.employee_name,
                source.payment_date,
                source.work_day_count,
                source.work_hours,
                source.overtime_hours,
                source.night_work_hours,
                source.basic_salary,
                source.allowance_total,
                source.gross_amount,
                source.health_insurance,
                source.child_care_contribution,
                source.pension_insurance,
                source.employment_insurance,
                source.social_insurance_total,
                source.income_tax,
                source.resident_tax,
                source.taxable_amount,
                source.legal_deduction_total,
                source.other_deduction_total,
                source.deduction_total,
                source.advance_payment_amount,
                source.legal_deposit_refund_amount,
                source.net_payment_amount,
                source.calculation_ready,
                source.calculation_error_code
            FROM vw_monthly_pay_slip_latest source
            WHERE source.tenant_id = ?
              AND source.target_month = ?
            ORDER BY source.employee_code, source.employee_id
            """;

    private final JdbcTemplate jdbcTemplate;

    public List<MonthlyPaymentDetailResponse> findDetails(
            String targetMonthText
    ) {
        YearMonth targetMonth =
                MonthlyOperationDateUtil.parseTargetMonth(targetMonthText);
        String tenantId = TenantContext.getTenantId();
        if (!StringUtils.hasText(tenantId)) {
            throw new IllegalStateException(
                    "月次明細の取得に必要なtenantIdがありません。"
            );
        }

        return jdbcTemplate.query(
                DETAIL_SQL,
                this::mapDetail,
                tenantId,
                targetMonth.atDay(1)
        );
    }

    private MonthlyPaymentDetailResponse mapDetail(
            ResultSet resultSet,
            int rowNumber
    ) throws SQLException {
        return MonthlyPaymentDetailResponse.builder()
                .employeeId(resultSet.getLong("employee_id"))
                .employeeCode(resultSet.getString("employee_code"))
                .employeeName(resultSet.getString("employee_name"))
                .paymentDate(resultSet.getObject(
                        "payment_date", java.time.LocalDate.class
                ))
                .workDayCount(resultSet.getInt("work_day_count"))
                .workHours(nvl(resultSet.getBigDecimal("work_hours")))
                .overtimeHours(nvl(resultSet.getBigDecimal("overtime_hours")))
                .nightWorkHours(nvl(resultSet.getBigDecimal("night_work_hours")))
                .basicSalary(nvl(resultSet.getBigDecimal("basic_salary")))
                .allowanceTotal(nvl(resultSet.getBigDecimal("allowance_total")))
                .grossAmount(nvl(resultSet.getBigDecimal("gross_amount")))
                .healthInsurance(nvl(resultSet.getBigDecimal("health_insurance")))
                .childCareContribution(nvl(resultSet.getBigDecimal("child_care_contribution")))
                .pensionInsurance(nvl(resultSet.getBigDecimal("pension_insurance")))
                .employmentInsurance(nvl(resultSet.getBigDecimal("employment_insurance")))
                .socialInsuranceTotal(nvl(resultSet.getBigDecimal("social_insurance_total")))
                .incomeTax(nvl(resultSet.getBigDecimal("income_tax")))
                .residentTax(nvl(resultSet.getBigDecimal("resident_tax")))
                .taxableAmount(nvl(resultSet.getBigDecimal("taxable_amount")))
                .legalDeductionTotal(nvl(resultSet.getBigDecimal("legal_deduction_total")))
                .otherDeductionTotal(nvl(resultSet.getBigDecimal("other_deduction_total")))
                .deductionTotal(nvl(resultSet.getBigDecimal("deduction_total")))
                .advancePaymentAmount(nvl(resultSet.getBigDecimal("advance_payment_amount")))
                .legalDepositRefundAmount(nvl(resultSet.getBigDecimal("legal_deposit_refund_amount")))
                .netPaymentAmount(nvl(resultSet.getBigDecimal("net_payment_amount")))
                .calculationReady(resultSet.getBoolean("calculation_ready"))
                .calculationErrorCode(resultSet.getString("calculation_error_code"))
                .build();
    }

    private BigDecimal nvl(BigDecimal value) {
        return value != null ? value : BigDecimal.ZERO;
    }
}
