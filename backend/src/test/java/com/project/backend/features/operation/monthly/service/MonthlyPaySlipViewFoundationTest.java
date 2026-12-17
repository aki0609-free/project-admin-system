package com.project.backend.features.operation.monthly.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

class MonthlyPaySlipViewFoundationTest {

    @Test
    void employeeMonthView_shouldIncludeApprovedReportsWithoutClosingRow()
            throws Exception {
        ClassPathResource resource = new ClassPathResource(
                "sql/system/report/pay_slip/"
                        + "monthly_pay_slip_view_foundation_v1.sql"
        );
        String sql = resource.getContentAsString(StandardCharsets.UTF_8);

        assertThat(sql)
                .contains("WITH month_period AS")
                .contains("FROM daily_report report")
                .contains("report.approval_status = 'APPROVED'")
                .contains("closing.id IS NULL")
                .contains("FROM month_period period");
    }
}
