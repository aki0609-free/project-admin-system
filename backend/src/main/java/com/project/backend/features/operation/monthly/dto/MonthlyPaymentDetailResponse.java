package com.project.backend.features.operation.monthly.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

import lombok.Builder;

/**
 * 月次給与明細の最新計算結果を、従業員・対象月単位で返す。
 *
 * <p>月次締めのスナップショットではなく、{@code vw_monthly_pay_slip_latest}
 * の現在値を参照する。</p>
 */
@Builder
public record MonthlyPaymentDetailResponse(
        Long employeeId,
        String employeeCode,
        String employeeName,
        LocalDate paymentDate,
        Integer workDayCount,
        BigDecimal workHours,
        BigDecimal overtimeHours,
        BigDecimal nightWorkHours,
        BigDecimal basicSalary,
        BigDecimal allowanceTotal,
        BigDecimal grossAmount,
        BigDecimal healthInsurance,
        BigDecimal childCareContribution,
        BigDecimal pensionInsurance,
        BigDecimal employmentInsurance,
        BigDecimal socialInsuranceTotal,
        BigDecimal incomeTax,
        BigDecimal residentTax,
        BigDecimal taxableAmount,
        BigDecimal legalDeductionTotal,
        BigDecimal otherDeductionTotal,
        BigDecimal deductionTotal,
        BigDecimal advancePaymentAmount,
        BigDecimal legalDepositRefundAmount,
        BigDecimal netPaymentAmount,
        boolean calculationReady,
        String calculationErrorCode
) {
}
