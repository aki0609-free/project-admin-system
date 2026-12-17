package com.project.backend.features.operation.monthly.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import com.project.backend.app.tenant.context.TenantContext;
import com.project.backend.features.operation.monthly.dto.MonthlyPaymentDetailResponse;

class MonthlyPaymentDetailServiceTest {

    private JdbcTemplate jdbcTemplate;
    private MonthlyPaymentDetailService service;

    @BeforeEach
    void setUp() {
        TenantContext.setTenantId("default");
        jdbcTemplate = mock(JdbcTemplate.class);
        service = new MonthlyPaymentDetailService(jdbcTemplate);
    }

    @AfterEach
    void tearDown() {
        TenantContext.clear();
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    @Test
    void findDetails_shouldReadCurrentMonthlyPaySlipViewWithoutClosing() throws Exception {
        when(jdbcTemplate.query(
                anyString(),
                any(RowMapper.class),
                any(Object[].class)
        )).thenAnswer(invocation -> {
            RowMapper mapper = invocation.getArgument(1);
            ResultSet resultSet = mock(ResultSet.class);
            when(resultSet.getLong("employee_id")).thenReturn(20L);
            when(resultSet.getString("employee_code")).thenReturn("FUYO-20");
            when(resultSet.getString("employee_name")).thenReturn("月次 太郎");
            when(resultSet.getObject("payment_date", LocalDate.class))
                    .thenReturn(LocalDate.of(2026, 12, 15));
            when(resultSet.getInt("work_day_count")).thenReturn(20);
            when(resultSet.getBigDecimal("work_hours"))
                    .thenReturn(new BigDecimal("160.00"));
            when(resultSet.getBigDecimal("gross_amount"))
                    .thenReturn(new BigDecimal("250000"));
            when(resultSet.getBigDecimal("deduction_total"))
                    .thenReturn(new BigDecimal("50000"));
            when(resultSet.getBigDecimal("net_payment_amount"))
                    .thenReturn(new BigDecimal("200000"));
            when(resultSet.getBoolean("calculation_ready")).thenReturn(true);
            return List.of(mapper.mapRow(resultSet, 0));
        });

        List<MonthlyPaymentDetailResponse> result =
                service.findDetails("2026-11");

        assertThat(result).singleElement().satisfies(detail -> {
            assertThat(detail.employeeId()).isEqualTo(20L);
            assertThat(detail.employeeCode()).isEqualTo("FUYO-20");
            assertThat(detail.paymentDate())
                    .isEqualTo(LocalDate.of(2026, 12, 15));
            assertThat(detail.workDayCount()).isEqualTo(20);
            assertThat(detail.workHours()).isEqualByComparingTo("160.00");
            assertThat(detail.grossAmount()).isEqualByComparingTo("250000");
            assertThat(detail.deductionTotal()).isEqualByComparingTo("50000");
            assertThat(detail.netPaymentAmount()).isEqualByComparingTo("200000");
            assertThat(detail.calculationReady()).isTrue();
        });
    }

    @Test
    void findDetails_shouldRejectRequestWithoutTenantContext() {
        TenantContext.clear();

        assertThatThrownBy(() -> service.findDetails("2026-11"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("tenantId");
        verifyNoInteractions(jdbcTemplate);
    }
}
