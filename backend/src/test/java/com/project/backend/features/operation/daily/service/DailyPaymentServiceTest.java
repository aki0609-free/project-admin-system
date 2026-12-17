package com.project.backend.features.operation.daily.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.project.backend.features.dailyreport.entity.DailyReport;
import com.project.backend.features.dailyreport.repository.DailyReportRepository;
import com.project.backend.features.employee.entity.Employee;
import com.project.backend.features.employee.entity.EmployeeContract;
import com.project.backend.features.employee.enums.PaymentCycle;
import com.project.backend.features.employee.enums.ApprovalStatus;
import com.project.backend.features.employee.repository.EmployeeContractRepository;
import com.project.backend.features.operation.daily.dto.DailyPaymentResponse;
import com.project.backend.features.operation.daily.dto.DailyPaymentReportDetailResponse;
import com.project.backend.features.operation.daily.dto.DailyPaymentPrintSummaryResponse;
import com.project.backend.features.operation.daily.mapper.DailyPaymentMapper;

class DailyPaymentServiceTest {

    private final DailyReportRepository reportRepository =
            mock(DailyReportRepository.class);
    private final EmployeeContractRepository contractRepository =
            mock(EmployeeContractRepository.class);
    private final DailyPaymentService service = new DailyPaymentService(
            reportRepository,
            contractRepository,
            new DailyPaymentMapper()
    );

    @Test
    void findByPaymentDate_shouldAggregateApprovedDailyReportsByEmployee() {
        LocalDate paymentDate = LocalDate.of(2026, 8, 10);
        when(reportRepository
                .findByPaymentDateAndApprovalStatusAndDeletedAtIsNullOrderByEmployeeEmployeeCodeAscWorkDateDescIdDesc(
                        paymentDate,
                        ApprovalStatus.APPROVED
                )).thenReturn(List.of(
                        report(10L, "E001", "富陽 太郎", "8000"),
                        report(10L, "E001", "富陽 太郎", "6500")
                ));
        when(contractRepository.findByEmployeeIdInAndDeletedAtIsNull(anyCollection()))
                .thenReturn(List.of(contract(10L, PaymentCycle.DAILY)));

        List<DailyPaymentResponse> result = service.findByPaymentDate(paymentDate);

        assertThat(result).hasSize(1);
        assertThat(result.getFirst().employeeId()).isEqualTo(10L);
        assertThat(result.getFirst().plannedAmount())
                .isEqualByComparingTo("14500");
        assertThat(result.getFirst().actualAmount())
                .isEqualByComparingTo("14500");
    }

    @Test
    void findByPaymentDate_shouldNotGeneratePaymentForMonthlyCycle() {
        LocalDate paymentDate = LocalDate.of(2026, 8, 10);
        when(reportRepository
                .findByPaymentDateAndApprovalStatusAndDeletedAtIsNullOrderByEmployeeEmployeeCodeAscWorkDateDescIdDesc(
                        paymentDate,
                        ApprovalStatus.APPROVED
                )).thenReturn(List.of(
                        report(10L, "E001", "富陽 太郎", "8000")
                ));
        when(contractRepository.findByEmployeeIdInAndDeletedAtIsNull(anyCollection()))
                .thenReturn(List.of(contract(10L, PaymentCycle.MONTHLY)));

        assertThat(service.findByPaymentDate(paymentDate)).isEmpty();
    }

    @Test
    void findDetailsByPaymentDate_shouldReturnOneRowPerApprovedDailyReport() {
        LocalDate paymentDate = LocalDate.of(2026, 8, 10);
        DailyReport first = report(10L, "E001", "富陽 太郎", "8000");
        first.setId(101L);
        first.setWorkDate(LocalDate.of(2026, 8, 8));
        first.setPaymentDate(paymentDate);
        first.setCustomerName("富陽建設");
        first.setSiteName("第一現場");
        first.setWorkHours(new BigDecimal("8.00"));
        first.setAllowanceAmount(new BigDecimal("500"));

        DailyReport second = report(10L, "E001", "富陽 太郎", "6500");
        second.setId(102L);
        second.setWorkDate(LocalDate.of(2026, 8, 9));
        second.setPaymentDate(paymentDate);
        second.setCustomerName("富陽建設");
        second.setSiteName("第二現場");
        second.setWorkHours(new BigDecimal("4.00"));

        when(reportRepository
                .findByPaymentDateAndApprovalStatusAndDeletedAtIsNullOrderByEmployeeEmployeeCodeAscWorkDateDescIdDesc(
                        paymentDate,
                        ApprovalStatus.APPROVED
                )).thenReturn(List.of(first, second));
        when(contractRepository.findByEmployeeIdInAndDeletedAtIsNull(anyCollection()))
                .thenReturn(List.of(contract(10L, PaymentCycle.DAILY)));

        List<DailyPaymentReportDetailResponse> result =
                service.findDetailsByPaymentDate(paymentDate);

        assertThat(result).hasSize(2);
        assertThat(result).extracting(DailyPaymentReportDetailResponse::reportId)
                .containsExactly(101L, 102L);
        assertThat(result.getFirst().customerName()).isEqualTo("富陽建設");
        assertThat(result.getFirst().siteName()).isEqualTo("第一現場");
        assertThat(result.getFirst().workHours()).isEqualByComparingTo("8.00");
        assertThat(result.getFirst().allowanceAmount()).isEqualByComparingTo("500");
    }

    @Test
    void getPrintSummary_shouldSumPerEmployeeDenominations() {
        LocalDate paymentDate = LocalDate.of(2026, 8, 10);
        when(reportRepository
                .findByPaymentDateAndApprovalStatusAndDeletedAtIsNullOrderByEmployeeEmployeeCodeAscWorkDateDescIdDesc(
                        paymentDate,
                        ApprovalStatus.APPROVED
                )).thenReturn(List.of(
                        report(10L, "E001", "富陽 太郎", "6000"),
                        report(20L, "E002", "富陽 次郎", "6000")
                ));
        when(contractRepository.findByEmployeeIdInAndDeletedAtIsNull(anyCollection()))
                .thenReturn(List.of(
                        contract(10L, PaymentCycle.DAILY),
                        contract(20L, PaymentCycle.DAILY)
                ));

        DailyPaymentPrintSummaryResponse result = service.getPrintSummary(paymentDate);

        assertThat(result.totalActualAmount()).isEqualByComparingTo("12000");
        assertThat(result.totalDenomination().yen10000()).isZero();
        assertThat(result.totalDenomination().yen5000()).isEqualTo(2);
        assertThat(result.totalDenomination().yen1000()).isEqualTo(2);
    }

    private DailyReport report(
            Long employeeId,
            String employeeCode,
            String employeeName,
            String estimatedNetPayAmount
    ) {
        Employee employee = new Employee();
        employee.setId(employeeId);
        employee.setEmployeeCode(employeeCode);
        employee.setEmployeeName(employeeName);

        DailyReport report = new DailyReport();
        report.setEmployee(employee);
        report.setEstimatedNetPayAmount(new BigDecimal(estimatedNetPayAmount));
        return report;
    }

    private EmployeeContract contract(Long employeeId, PaymentCycle paymentCycle) {
        Employee employee = new Employee();
        employee.setId(employeeId);

        EmployeeContract contract = new EmployeeContract();
        contract.setEmployee(employee);
        contract.setPaymentCycle(paymentCycle);
        return contract;
    }
}
