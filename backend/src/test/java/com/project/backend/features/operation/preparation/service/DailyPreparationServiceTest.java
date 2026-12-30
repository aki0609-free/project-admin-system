package com.project.backend.features.operation.preparation.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.ArgumentMatchers.any;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.project.backend.features.customer.entity.Customer;
import com.project.backend.features.customer.entity.CustomerSite;
import com.project.backend.features.customer.repository.CustomerRepository;
import com.project.backend.features.customer.repository.CustomerSiteRepository;
import com.project.backend.features.employee.entity.Employee;
import com.project.backend.features.employee.repository.EmployeeRepository;
import com.project.backend.features.dailyreport.repository.DailyReportRepository;
import com.project.backend.features.dailyreport.service.DailyReportBillingRateService;
import com.project.backend.features.operation.preparation.dto.DailyPreparationAssignmentBulkSaveItemRequest;
import com.project.backend.features.operation.preparation.dto.DailyPreparationAssignmentBulkSaveRequest;
import com.project.backend.features.operation.preparation.dto.DailyPreparationAssignmentSaveRequest;
import com.project.backend.features.operation.preparation.dto.DailyPreparationDispatchSaveRequest;
import com.project.backend.features.operation.preparation.dto.DailyPreparationDispatchBulkSaveItemRequest;
import com.project.backend.features.operation.preparation.dto.DailyPreparationDispatchBulkSaveRequest;
import com.project.backend.features.operation.preparation.entity.DailyPreparation;
import com.project.backend.features.operation.preparation.entity.DailyPreparationAssignment;
import com.project.backend.features.operation.preparation.entity.DailyPreparationDispatch;
import com.project.backend.features.operation.preparation.mapper.DailyPreparationMapper;
import com.project.backend.features.operation.preparation.repository.DailyPreparationAssignmentRepository;
import com.project.backend.features.operation.preparation.repository.DailyPreparationDispatchRepository;
import com.project.backend.features.operation.preparation.repository.DailyPreparationRepository;

class DailyPreparationServiceTest {

    private static final Instant NOW = Instant.parse("2026-09-05T00:00:00Z");

    private DailyPreparationRepository preparationRepository;
    private DailyPreparationAssignmentRepository assignmentRepository;
    private DailyPreparationDispatchRepository dispatchRepository;
    private EmployeeRepository employeeRepository;
    private CustomerRepository customerRepository;
    private CustomerSiteRepository siteRepository;
    private DailyReportRepository dailyReportRepository;
    private DailyPreparationService service;

    @BeforeEach
    void setUp() {
        preparationRepository = mock(DailyPreparationRepository.class);
        assignmentRepository = mock(DailyPreparationAssignmentRepository.class);
        dispatchRepository = mock(DailyPreparationDispatchRepository.class);
        employeeRepository = mock(EmployeeRepository.class);
        customerRepository = mock(CustomerRepository.class);
        siteRepository = mock(CustomerSiteRepository.class);
        dailyReportRepository = mock(DailyReportRepository.class);
        service = new DailyPreparationService(
                preparationRepository,
                assignmentRepository,
                dispatchRepository,
                employeeRepository,
                customerRepository,
                siteRepository,
                dailyReportRepository,
                mock(DailyReportBillingRateService.class),
                new DailyPreparationMapper(),
                Clock.fixed(NOW, ZoneOffset.UTC)
        );
    }

    @Test
    void bulkSaveAssignments_shouldRestoreDeletedAssignmentWithNewValues() {
        DailyPreparation preparation = preparation(1L);
        Employee employee = employee(10L);
        Customer customer = customer(20L, "顧客A");
        CustomerSite site = site(30L, 20L, "現場A");
        DailyPreparationAssignment deleted = new DailyPreparationAssignment();
        deleted.setId(11L);
        deleted.setPreparationId(1L);
        deleted.setEmployeeId(10L);
        deleted.setCustomerSiteId(99L);
        deleted.setWorkDescription("削除前の内容");
        deleted.setDeletedAt(NOW.minusSeconds(60));

        DailyPreparationAssignmentBulkSaveItemRequest item =
                new DailyPreparationAssignmentBulkSaveItemRequest();
        item.setEmployeeId(10L);
        item.setCustomerId(20L);
        item.setCustomerSiteId(30L);
        item.setWorkDescription("再入力した内容");
        item.setNewFlag(true);
        DailyPreparationAssignmentBulkSaveRequest request =
                new DailyPreparationAssignmentBulkSaveRequest();
        request.setPreparationId(1L);
        request.setItems(List.of(item));

        when(preparationRepository.findByIdAndDeletedAtIsNull(1L))
                .thenReturn(Optional.of(preparation));
        when(employeeRepository.findByIdAndDeletedAtIsNull(10L))
                .thenReturn(Optional.of(employee));
        when(customerRepository.findByIdAndDeletedAtIsNull(20L))
                .thenReturn(Optional.of(customer));
        when(siteRepository.findByIdAndDeletedAtIsNull(30L))
                .thenReturn(Optional.of(site));
        when(assignmentRepository.findIncludingDeleted("default", 1L, 10L))
                .thenReturn(Optional.of(deleted));
        when(assignmentRepository.save(deleted)).thenReturn(deleted);
        when(assignmentRepository.findByPreparationIdAndDeletedAtIsNullOrderByEmployeeCodeAscIdAsc(1L))
                .thenReturn(List.of(deleted));

        service.bulkSaveAssignments(request);

        verify(assignmentRepository).save(deleted);
        assertThat(deleted.getId()).isEqualTo(11L);
        assertThat(deleted.getDeletedAt()).isNull();
        assertThat(deleted.getCustomerSiteId()).isEqualTo(30L);
        assertThat(deleted.getWorkDescription()).isEqualTo("再入力した内容");
    }

    @Test
    void createAssignment_shouldNotOverwriteActiveAssignment() {
        when(preparationRepository.findByIdAndDeletedAtIsNull(1L))
                .thenReturn(Optional.of(preparation(1L)));
        when(employeeRepository.findByIdAndDeletedAtIsNull(10L))
                .thenReturn(Optional.of(employee(10L)));
        when(assignmentRepository.findIncludingDeleted("default", 1L, 10L))
                .thenReturn(Optional.of(new DailyPreparationAssignment()));

        assertThatThrownBy(() -> service.createAssignment(assignmentRequest(1L, 10L, 20L, 30L)))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("配置は既に存在します");
        verify(assignmentRepository, never()).save(any(DailyPreparationAssignment.class));
    }

    @Test
    void createAssignment_shouldRejectCustomerAndSiteOwnedByDifferentCustomer() {
        DailyPreparation preparation = preparation(1L);
        Employee employee = employee(10L);
        Customer customerA = customer(20L, "顧客A");
        Customer customerB = customer(21L, "顧客B");
        CustomerSite site = site(30L, customerB.getId(), "B現場");
        DailyPreparationAssignmentSaveRequest request = assignmentRequest(
                preparation.getId(),
                employee.getId(),
                customerA.getId(),
                site.getId()
        );

        when(preparationRepository.findByIdAndDeletedAtIsNull(1L))
                .thenReturn(Optional.of(preparation));
        when(employeeRepository.findByIdAndDeletedAtIsNull(10L))
                .thenReturn(Optional.of(employee));
        when(customerRepository.findByIdAndDeletedAtIsNull(20L))
                .thenReturn(Optional.of(customerA));
        when(customerRepository.findByIdAndDeletedAtIsNull(21L))
                .thenReturn(Optional.of(customerB));
        when(siteRepository.findByIdAndDeletedAtIsNull(30L))
                .thenReturn(Optional.of(site));

        assertThatThrownBy(() -> service.createAssignment(request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("組み合わせが一致しません");
    }

    @Test
    void createDispatch_shouldRejectNegativeVehicleCount() {
        DailyPreparationDispatchSaveRequest request = new DailyPreparationDispatchSaveRequest();
        request.setPreparationId(1L);
        request.setCustomerSiteId(30L);
        request.setVehicleCount(-1);

        assertThatThrownBy(() -> service.createDispatch(request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("0以上");
    }

    @Test
    void bulkSaveAssignments_shouldRejectUpdatedRowWithoutId() {
        DailyPreparation preparation = preparation(1L);
        DailyPreparationAssignmentBulkSaveItemRequest item =
                new DailyPreparationAssignmentBulkSaveItemRequest();
        item.setEmployeeId(10L);
        item.setUpdatedFlag(true);
        DailyPreparationAssignmentBulkSaveRequest request =
                new DailyPreparationAssignmentBulkSaveRequest();
        request.setPreparationId(1L);
        request.setItems(List.of(item));
        when(preparationRepository.findByIdAndDeletedAtIsNull(1L))
                .thenReturn(Optional.of(preparation));

        assertThatThrownBy(() -> service.bulkSaveAssignments(request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("IDは必須");
    }

    @Test
    void bulkSaveAssignments_shouldSoftDeleteDispatchWithoutActiveAssignment() {
        DailyPreparation preparation = preparation(1L);
        DailyPreparationAssignment assignment = new DailyPreparationAssignment();
        assignment.setId(11L);
        assignment.setPreparationId(1L);
        assignment.setEmployeeId(10L);
        DailyPreparationDispatch dispatch = new DailyPreparationDispatch();
        dispatch.setId(40L);
        dispatch.setPreparationId(1L);
        dispatch.setCustomerSiteId(30L);

        DailyPreparationAssignmentBulkSaveItemRequest item =
                new DailyPreparationAssignmentBulkSaveItemRequest();
        item.setId(assignment.getId());
        item.setEmployeeId(assignment.getEmployeeId());
        item.setDeletedFlag(true);
        DailyPreparationAssignmentBulkSaveRequest request =
                new DailyPreparationAssignmentBulkSaveRequest();
        request.setPreparationId(1L);
        request.setItems(List.of(item));

        when(preparationRepository.findByIdAndDeletedAtIsNull(1L))
                .thenReturn(Optional.of(preparation));
        when(assignmentRepository.findByIdAndDeletedAtIsNull(11L))
                .thenReturn(Optional.of(assignment));
        when(dailyReportRepository.existsByEmployeeIdAndWorkDateAndDeletedAtIsNull(
                10L, LocalDate.of(2026, 9, 5)))
                .thenReturn(false);
        when(assignmentRepository
                .findByPreparationIdAndDeletedAtIsNullOrderByEmployeeCodeAscIdAsc(1L))
                .thenReturn(List.of());
        when(dispatchRepository
                .findByPreparationIdAndDeletedAtIsNullOrderByCustomerNameAscSiteNameAscIdAsc(1L))
                .thenReturn(List.of(dispatch));

        service.bulkSaveAssignments(request);

        assertThat(assignment.getDeletedAt()).isEqualTo(NOW);
        assertThat(dispatch.getDeletedAt()).isEqualTo(NOW);
    }

    @Test
    void bulkSaveAssignments_shouldKeepDispatchUsedByAnotherAssignment() {
        DailyPreparation preparation = preparation(1L);
        DailyPreparationAssignment deletedAssignment = new DailyPreparationAssignment();
        deletedAssignment.setId(11L);
        deletedAssignment.setPreparationId(1L);
        deletedAssignment.setEmployeeId(10L);
        deletedAssignment.setCustomerSiteId(30L);
        DailyPreparationAssignment activeAssignment = new DailyPreparationAssignment();
        activeAssignment.setId(12L);
        activeAssignment.setPreparationId(1L);
        activeAssignment.setEmployeeId(20L);
        activeAssignment.setCustomerSiteId(30L);
        DailyPreparationDispatch dispatch = new DailyPreparationDispatch();
        dispatch.setId(40L);
        dispatch.setPreparationId(1L);
        dispatch.setCustomerSiteId(30L);

        DailyPreparationAssignmentBulkSaveItemRequest item =
                new DailyPreparationAssignmentBulkSaveItemRequest();
        item.setId(deletedAssignment.getId());
        item.setEmployeeId(deletedAssignment.getEmployeeId());
        item.setDeletedFlag(true);
        DailyPreparationAssignmentBulkSaveRequest request =
                new DailyPreparationAssignmentBulkSaveRequest();
        request.setPreparationId(1L);
        request.setItems(List.of(item));

        when(preparationRepository.findByIdAndDeletedAtIsNull(1L))
                .thenReturn(Optional.of(preparation));
        when(assignmentRepository.findByIdAndDeletedAtIsNull(11L))
                .thenReturn(Optional.of(deletedAssignment));
        when(assignmentRepository
                .findByPreparationIdAndDeletedAtIsNullOrderByEmployeeCodeAscIdAsc(1L))
                .thenReturn(List.of(activeAssignment));
        when(dispatchRepository
                .findByPreparationIdAndDeletedAtIsNullOrderByCustomerNameAscSiteNameAscIdAsc(1L))
                .thenReturn(List.of(dispatch));

        service.bulkSaveAssignments(request);

        assertThat(deletedAssignment.getDeletedAt()).isEqualTo(NOW);
        assertThat(dispatch.getDeletedAt()).isNull();
    }

    @Test
    void bulkSaveAssignments_shouldRestoreDeletedDispatchWhenSiteIsAssignedAgain() {
        DailyPreparation preparation = preparation(1L);
        DailyPreparationAssignment activeAssignment = new DailyPreparationAssignment();
        activeAssignment.setId(12L);
        activeAssignment.setPreparationId(1L);
        activeAssignment.setEmployeeId(20L);
        activeAssignment.setCustomerSiteId(30L);
        DailyPreparationDispatch deletedDispatch = new DailyPreparationDispatch();
        deletedDispatch.setId(40L);
        deletedDispatch.setPreparationId(1L);
        deletedDispatch.setCustomerSiteId(30L);
        deletedDispatch.setDistanceFromCompanyKm(new BigDecimal("5.0"));
        deletedDispatch.setVehicleCount(1);
        deletedDispatch.setDeletedAt(NOW.minusSeconds(60));

        DailyPreparationAssignmentBulkSaveRequest request =
                new DailyPreparationAssignmentBulkSaveRequest();
        request.setPreparationId(1L);
        request.setItems(List.of());

        when(preparationRepository.findByIdAndDeletedAtIsNull(1L))
                .thenReturn(Optional.of(preparation));
        when(assignmentRepository
                .findByPreparationIdAndDeletedAtIsNullOrderByEmployeeCodeAscIdAsc(1L))
                .thenReturn(List.of(activeAssignment));
        when(dispatchRepository
                .findByPreparationIdAndDeletedAtIsNullOrderByCustomerNameAscSiteNameAscIdAsc(1L))
                .thenReturn(List.of());
        when(dispatchRepository.findIncludingDeleted("default", 1L, 30L))
                .thenReturn(Optional.of(deletedDispatch));

        service.bulkSaveAssignments(request);

        assertThat(deletedDispatch.getDeletedAt()).isNull();
        assertThat(deletedDispatch.getDistanceFromCompanyKm())
                .isEqualByComparingTo("5.0");
        assertThat(deletedDispatch.getVehicleCount()).isEqualTo(1);
    }

    @Test
    void bulkSaveDispatches_shouldUpdateRestoredRowInsteadOfInsertingDuplicate() {
        DailyPreparation preparation = preparation(1L);
        Customer customer = customer(20L, "顧客A");
        CustomerSite site = site(30L, customer.getId(), "A現場");
        DailyPreparationDispatch restoredDispatch = new DailyPreparationDispatch();
        restoredDispatch.setId(40L);
        restoredDispatch.setPreparationId(1L);
        restoredDispatch.setCustomerSiteId(30L);
        restoredDispatch.setDistanceFromCompanyKm(new BigDecimal("5.0"));
        restoredDispatch.setVehicleCount(1);

        DailyPreparationDispatchBulkSaveItemRequest item =
                new DailyPreparationDispatchBulkSaveItemRequest();
        item.setCustomerId(customer.getId());
        item.setCustomerSiteId(site.getId());
        item.setDistanceFromCompanyKm(new BigDecimal("7.5"));
        item.setVehicleCount(2);
        item.setOtherAmount(new BigDecimal("300"));
        item.setNewFlag(true);
        DailyPreparationDispatchBulkSaveRequest request =
                new DailyPreparationDispatchBulkSaveRequest();
        request.setPreparationId(1L);
        request.setItems(List.of(item));

        when(preparationRepository.findByIdAndDeletedAtIsNull(1L))
                .thenReturn(Optional.of(preparation));
        when(siteRepository.findByIdAndDeletedAtIsNull(30L))
                .thenReturn(Optional.of(site));
        when(customerRepository.findByIdAndDeletedAtIsNull(20L))
                .thenReturn(Optional.of(customer));
        when(dispatchRepository.findIncludingDeleted("default", 1L, 30L))
                .thenReturn(Optional.of(restoredDispatch));
        when(dispatchRepository.save(restoredDispatch))
                .thenReturn(restoredDispatch);

        service.bulkSaveDispatches(request);

        assertThat(restoredDispatch.getId()).isEqualTo(40L);
        assertThat(restoredDispatch.getDeletedAt()).isNull();
        assertThat(restoredDispatch.getDistanceFromCompanyKm())
                .isEqualByComparingTo("7.5");
        assertThat(restoredDispatch.getVehicleCount()).isEqualTo(2);
        assertThat(restoredDispatch.getOtherAmount())
                .isEqualByComparingTo("300");
        verify(dispatchRepository).save(restoredDispatch);
    }

    @Test
    void bulkSaveAssignments_shouldRejectResetWhenDailyReportExists() {
        DailyPreparation preparation = preparation(1L);
        DailyPreparationAssignment assignment = new DailyPreparationAssignment();
        assignment.setId(11L);
        assignment.setPreparationId(1L);
        assignment.setEmployeeId(10L);

        DailyPreparationAssignmentBulkSaveItemRequest item =
                new DailyPreparationAssignmentBulkSaveItemRequest();
        item.setId(assignment.getId());
        item.setEmployeeId(assignment.getEmployeeId());
        item.setDeletedFlag(true);
        DailyPreparationAssignmentBulkSaveRequest request =
                new DailyPreparationAssignmentBulkSaveRequest();
        request.setPreparationId(1L);
        request.setItems(List.of(item));

        when(preparationRepository.findByIdAndDeletedAtIsNull(1L))
                .thenReturn(Optional.of(preparation));
        when(assignmentRepository.findByIdAndDeletedAtIsNull(11L))
                .thenReturn(Optional.of(assignment));
        when(dailyReportRepository.existsByEmployeeIdAndWorkDateAndDeletedAtIsNull(
                10L, LocalDate.of(2026, 9, 5)))
                .thenReturn(true);

        assertThatThrownBy(() -> service.bulkSaveAssignments(request))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("日報が登録済み");
        assertThat(assignment.getDeletedAt()).isNull();
    }

    @Test
    void updateNote_shouldKeepTrimmedMemo() {
        DailyPreparation preparation = preparation(1L);
        when(preparationRepository.findByIdAndDeletedAtIsNull(1L))
                .thenReturn(Optional.of(preparation));
        when(preparationRepository.save(preparation)).thenReturn(preparation);
        when(assignmentRepository
                .findByPreparationIdAndDeletedAtIsNullOrderByEmployeeCodeAscIdAsc(1L))
                .thenReturn(List.of());
        when(dispatchRepository
                .findByPreparationIdAndDeletedAtIsNullOrderByCustomerNameAscSiteNameAscIdAsc(1L))
                .thenReturn(List.of());

        service.updateNote(1L, "  集合場所は正面玄関  ");

        assertThat(preparation.getNote()).isEqualTo("集合場所は正面玄関");
        verify(preparationRepository).save(preparation);
    }

    private DailyPreparation preparation(Long id) {
        DailyPreparation value = new DailyPreparation();
        value.setId(id);
        value.setTenantId("default");
        value.setTargetDate(LocalDate.of(2026, 9, 5));
        return value;
    }

    private Employee employee(Long id) {
        Employee value = new Employee();
        value.setId(id);
        value.setEmployeeCode("E001");
        value.setEmployeeName("テスト従業員");
        return value;
    }

    private Customer customer(Long id, String name) {
        Customer value = new Customer();
        value.setId(id);
        value.setName(name);
        return value;
    }

    private CustomerSite site(Long id, Long customerId, String name) {
        CustomerSite value = new CustomerSite();
        value.setId(id);
        value.setCustomerId(customerId);
        value.setName(name);
        return value;
    }

    private DailyPreparationAssignmentSaveRequest assignmentRequest(
            Long preparationId,
            Long employeeId,
            Long customerId,
            Long siteId
    ) {
        DailyPreparationAssignmentSaveRequest request =
                new DailyPreparationAssignmentSaveRequest();
        request.setPreparationId(preparationId);
        request.setEmployeeId(employeeId);
        request.setCustomerId(customerId);
        request.setCustomerSiteId(siteId);
        return request;
    }
}
