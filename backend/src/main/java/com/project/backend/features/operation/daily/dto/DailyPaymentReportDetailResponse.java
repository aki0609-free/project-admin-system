package com.project.backend.features.operation.daily.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;

import com.project.backend.features.dailyreport.enums.VehicleArrangementType;

import lombok.Builder;

/**
 * 日次管理の明細タブに表示する、日報1件単位の参照モデル。
 *
 * <p>日次支払の従業員単位集計とは粒度が異なるため、
 * {@link DailyPaymentResponse} には混在させない。</p>
 */
@Builder
public record DailyPaymentReportDetailResponse(
        Long reportId,
        LocalDate workDate,
        LocalDate paymentDate,

        Long employeeId,
        String employeeCode,
        String employeeName,

        String customerName,
        String siteName,
        String jobName,
        String workDescription,

        LocalTime startTime,
        LocalTime endTime,
        Integer breakMinutes,
        BigDecimal workHours,
        BigDecimal overtimeHours,
        BigDecimal nightWorkHours,
        BigDecimal holidayWorkHours,

        BigDecimal normalPayAmount,
        BigDecimal overtimePayAmount,
        BigDecimal nightPayAmount,
        BigDecimal holidayPayAmount,
        BigDecimal allowanceAmount,
        BigDecimal deductionAmount,
        BigDecimal loanRepaymentAmount,
        BigDecimal savingAmount,
        BigDecimal savingWithdrawalAmount,
        BigDecimal estimatedGrossPayAmount,
        BigDecimal estimatedNetPayAmount,

        VehicleArrangementType vehicleArrangementType,
        BigDecimal mileage,
        Integer passengerCount,
        BigDecimal paidLeaveDays
) {
}
