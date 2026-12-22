import {
  computed,
  reactive,
  ref,
  watch,
  onBeforeUnmount,
  nextTick,
  type Ref,
} from 'vue'

import {
  storeToRefs,
} from 'pinia'

import type {
  ToolbarItem,
} from '@/shared/ui/toolbar/types'

import type {
  DailyReportDetailResponse,
} from '@/features/dailyreport/types/dailyReportApiTypes'

import type {
  DailyReportForm,
} from '@/features/dailyreport/types/dailyReportFormTypes'

import {
  createEmptyDailyReportForm,
  toDailyReportForm,
} from '@/features/dailyreport/utils/dailyReportFormFactory'

import type {
  EmployeeListItemResponse,
} from '@/features/employees/types/employeeApiTypes'

import type {
  EmployeeContractQueryResponse,
} from '@/features/employees/types/employeeWorkApiTypes'

import {
  useEmployeeFinanceSummaryQuery,
} from '@/features/employees/api/useEmployeeFinanceSummaryQuery'

import {
  useEmployeeContractQuery,
} from '@/features/employees/api/useEmployeeContractQuery'

import {
  useCustomerMasterStore,
} from '@/features/customer/store/useCustomerMasterStore'

import {
  calculateDailyReportWorkTimes,
} from '@/features/dailyreport/utils/dailyReportTimeCalculator'

import {
  dailyReportSchema,
} from '@/features/dailyreport/schemas/dailyReportSchema'
import { useDailyReportInputItemsPreviewMutation } from '@/features/dailyreport/api/useDailyReportInputItemsPreviewMutation'
import { mergeDailyReportPreviewItems } from '@/features/dailyreport/utils/dailyReportPreviewItems'
import { useDailyReportEstimatedPayPreviewMutation } from '@/features/dailyreport/api/useDailyReportEstimatedPayPreviewMutation'
import { toDailyReportSaveRequest } from '@/features/dailyreport/utils/dailyReportConverters'
import { fetchDailyReportPreparationDefaults } from '@/features/dailyreport/api/fetchDailyReportPreparationDefaults'
import { fetchDailyReportDateSuggestion } from '@/features/dailyreport/api/fetchDailyReportDateSuggestion'
import { calculateSuggestedPaymentDate } from '@/features/dailyreport/utils/paymentDateSuggestion'
import { businessDateWithOffset } from '@/shared/utils/DateUtils'
import { shouldPreserveSavedDailyReportCalculation } from '@/features/dailyreport/utils/dailyReportCalculationLifecycle'

import {
  useDailyReportBilling,
} from './useDailyReportBilling'

import {
  useDailyReportFormFields,
} from './useDailyReportFormFields'

import type {
  DailyReportCreateParams,
} from './useDailyReportDialog'

type DailyReportTab =
  | 'basic'
  | 'vehicle'
  | 'billing'
  | 'allowance'
  | 'deduction'
  | 'finance'

export const useDailyReportEditDialog = (
  visible: Ref<boolean>,
  dailyReport: Ref<DailyReportDetailResponse | null>,
  createParams: Ref<DailyReportCreateParams | null>,
  employees: Ref<EmployeeListItemResponse[]>,
  emitSave: (form: DailyReportForm) => void,
  emitDelete: (form: DailyReportForm) => void,
) => {
  const customerStore =
    useCustomerMasterStore()

  const {
    customerOptions,
  } = storeToRefs(customerStore)

  const activeTab =
    ref<DailyReportTab>('basic')

  const applyingDetail =
    ref(false)

  const applyingPayrollPreview =
    ref(false)

  const payrollItemsError =
    ref('')

  const preparationDefaultsMessage =
    ref('')

  const saveError =
    ref('')

  const applyingPreparationDefaults =
    ref(false)

  const paymentDateManuallyEdited =
    ref(false)

  let preparationDefaultsSequence = 0
  let workDateSuggestionSequence = 0
  let paymentDateSuggestionSequence = 0
  let preserveSavedPayrollItemsOnNextPreview = false
  let existingReportCalculationPristine = false

  let appliedPreparationDefaults: {
    employeeId: number
    workDate: string
    customerId: number | null
    customerSiteId: number | null
    workDescription: string
    vehicleArrangementType: DailyReportForm['vehicleArrangementType']
    mileage: number
    passengerCount: number
  } | null = null

  const payrollItemsPreview =
    useDailyReportInputItemsPreviewMutation()

  const estimatedPayPreview =
    useDailyReportEstimatedPayPreviewMutation()

  const payrollItemsLoading =
    computed(() =>
      payrollItemsPreview.isPending.value
      || estimatedPayPreview.isPending.value,
    )

  const formModel =
    reactive<DailyReportForm>(
      createEmptyDailyReportForm(),
    )

  const financeQuery =
    useEmployeeFinanceSummaryQuery(
      computed(
        () => formModel.employeeId,
      ),
    )

  const contractQuery =
    useEmployeeContractQuery(
      computed(
        () => formModel.employeeId,
      ),
    )

  const siteOptions = computed(() =>
    customerStore.siteOptions(
      formModel.customerId,
    ),
  )

  const hasActiveLoan = computed(
    () =>
      financeQuery.summary.value
        ?.hasActiveLoan === true,
  )

  const hasActiveSaving = computed(
    () =>
      financeQuery.summary.value
        ?.hasActiveSaving === true,
  )

  const {
    billingRateLoading,
    applicableBillingRates,
    selectedApplicableBillingRate,
    jobOptions,
    siteRoleOptions,
    clearBillingSelection,
    applyBillingRatePreview,
  } = useDailyReportBilling({
    visible,
    applyingDetail,
    formModel,
  })

  const {
    fields,
    vehicleFields,
    billingFields,
    financeFields,
  } = useDailyReportFormFields({
    employees,
    workDate: computed(() => formModel.workDate),
    customerOptions,
    siteOptions,
    jobOptions,
    siteRoleOptions,
    hasActiveLoan,
    hasActiveSaving,
    onPaymentDateInput: () => {
      if (!applyingDetail.value) {
        paymentDateManuallyEdited.value = true
      }
    },
  })

  const nvl = (
    value: number | null | undefined,
  ): number =>
    Number(value ?? 0)

  const calculateBasePayAmount = (
    contract: EmployeeContractQueryResponse | null,
  ): number => {
    if (!contract?.salaryType) {
      return 0
    }

    switch (contract.salaryType) {
      case 'MONTHLY':
        return 0

      case 'WEEKLY': {
        const weeklyWage =
          nvl(contract.weeklyWage)

        const standardWeeklyHours =
          nvl(
            contract.standardWorkingHours,
          ) > 0
            ? nvl(
              contract.standardWorkingHours,
            )
            : 40

        /*
         * 深夜時間は時間帯区分であり、
         * 通常・残業・休日時間と重複するため
         * 実労働時間には加算しない。
         */
        const totalHours =
          nvl(formModel.workHours)
          + nvl(formModel.overtimeHours)
          + nvl(formModel.holidayWorkHours)

        return weeklyWage
          * (
            totalHours
            / standardWeeklyHours
          )
      }

      case 'DAILY':
        return nvl(
          contract.dailyWage,
        )

      case 'HOURLY':
        return nvl(
          contract.hourlyWage,
        ) * (
          nvl(formModel.workHours)
          + nvl(formModel.overtimeHours)
          + nvl(formModel.holidayWorkHours)
        )

      default:
        return 0
    }
  }

  const recalculateEstimatedPay = () => {
    const basePayAmount =
      calculateBasePayAmount(
        contractQuery.contract.value,
      )

    const gross =
      basePayAmount
      + nvl(formModel.allowanceAmount)

    const net =
      gross
      - nvl(formModel.deductionAmount)
      - nvl(formModel.savingAmount)
      - nvl(
        formModel.loanRepaymentAmount,
      )
      + nvl(formModel.savingWithdrawalAmount)

    formModel.estimatedGrossPayAmount =
      Math.round(gross)

    formModel.estimatedNetPayAmount =
      Math.round(net)
  }

  const preserveSavedCalculation = () =>
    shouldPreserveSavedDailyReportCalculation(
      formModel.id,
      existingReportCalculationPristine,
    )

  const beginCalculationInputEdit = () => {
    if (applyingDetail.value) {
      return false
    }

    existingReportCalculationPristine = false
    return true
  }

  const calculateWorkTimes = () => {
    if (!beginCalculationInputEdit()) {
      return
    }

    const result =
      calculateDailyReportWorkTimes({
        workDate:
          formModel.workDate,

        startTime:
          formModel.startTime,

        endTime:
          formModel.endTime,

        breakMinutes:
          formModel.breakMinutes,

        holidayPremiumEligible:
          formModel.holidayPremiumEligible,
      })

    if (!result) {
      recalculateEstimatedPay()
      return
    }

    formModel.workHours =
      result.workHours

    formModel.overtimeHours =
      result.overtimeHours

    formModel.nightWorkHours =
      result.nightWorkHours

    formModel.holidayWorkHours =
      result.holidayWorkHours

    recalculateEstimatedPay()
  }

  let payrollItemsPreviewTimer:
    ReturnType<typeof setTimeout>
    | undefined

  let estimatedPayPreviewTimer:
    ReturnType<typeof setTimeout>
    | undefined

  let payrollItemsPreviewSequence = 0
  let estimatedPayPreviewSequence = 0

  const applyPreviewItems = (
    response: Awaited<
      ReturnType<
        typeof payrollItemsPreview.mutateAsync
      >
    >,
  ) => {
    applyingPayrollPreview.value = true

    try {
      formModel.allowances = mergeDailyReportPreviewItems(
        formModel.allowances,
        response.allowances,
        preserveSavedPayrollItemsOnNextPreview,
      )

      formModel.deductions = mergeDailyReportPreviewItems(
        formModel.deductions,
        response.deductions,
        preserveSavedPayrollItemsOnNextPreview,
      )

      preserveSavedPayrollItemsOnNextPreview = false
    } finally {
      applyingPayrollPreview.value = false
    }
  }

  const previewPayrollItems =
    async (hydrateSavedItemMetadata = false) => {
      if (
        !visible.value
        || applyingDetail.value
        || (preserveSavedCalculation() && !hydrateSavedItemMetadata)
        || formModel.employeeId == null
        || !formModel.workDate.trim()
      ) {
        return
      }

      const sequence =
        ++payrollItemsPreviewSequence

      payrollItemsError.value = ''

      try {
        const response =
          await payrollItemsPreview
            .mutateAsync(
              toDailyReportSaveRequest(
                formModel,
              ),
            )

        if (
          sequence
          !== payrollItemsPreviewSequence
        ) {
          return
        }

        applyPreviewItems(response)
        scheduleEstimatedPayPreview()
      } catch (error) {
        if (
          sequence
          !== payrollItemsPreviewSequence
        ) {
          return
        }

        payrollItemsError.value =
          error instanceof Error
            ? error.message
            : '手当・控除の自動計算に失敗しました。'
      }
    }

  const previewEstimatedPay = async () => {
    if (
      !visible.value
      || applyingDetail.value
      || preserveSavedCalculation()
      || formModel.employeeId == null
      || !formModel.workDate.trim()
    ) {
      return
    }

    const sequence = ++estimatedPayPreviewSequence

    try {
      const estimated = await estimatedPayPreview.mutateAsync(
        toDailyReportSaveRequest(formModel),
      )

      if (sequence !== estimatedPayPreviewSequence) {
        return
      }

      formModel.estimatedGrossPayAmount =
        Number(estimated.estimatedGrossPayAmount ?? 0)
      formModel.estimatedNetPayAmount =
        Number(estimated.estimatedNetPayAmount ?? 0)
    } catch (error) {
      if (sequence !== estimatedPayPreviewSequence) {
        return
      }

      payrollItemsError.value =
        error instanceof Error
          ? error.message
          : '概算支給額の計算に失敗しました。'
    }
  }

  function scheduleEstimatedPayPreview() {
    if (estimatedPayPreviewTimer) {
      clearTimeout(estimatedPayPreviewTimer)
    }

    estimatedPayPreviewTimer = setTimeout(
      () => {
        void previewEstimatedPay()
      },
      300,
    )
  }

  const schedulePayrollItemPreview =
    () => {
      // 概算支給額は手当・控除Previewと独立させる。
      // 手当・控除側が失敗しても、勤務時間変更後の金額を更新する。
      scheduleEstimatedPayPreview()

      if (payrollItemsPreviewTimer) {
        clearTimeout(payrollItemsPreviewTimer)
      }

      payrollItemsPreviewTimer = setTimeout(
        () => {
          void previewPayrollItems()
        },
        400,
      )
    }

  onBeforeUnmount(() => {
    if (payrollItemsPreviewTimer) {
      clearTimeout(payrollItemsPreviewTimer)
    }
    if (estimatedPayPreviewTimer) {
      clearTimeout(estimatedPayPreviewTimer)
    }
    // 進行中の古いレスポンスは破棄する。
    payrollItemsPreviewSequence += 1
    estimatedPayPreviewSequence += 1
  })

  const applyCustomerSnapshot = () => {
    const customer =
      customerStore.findCustomer(
        formModel.customerId,
      )

    formModel.customerName =
      customer?.name
      ?? formModel.customerName
      ?? ''

    const site =
      customerStore.findSite(
        formModel.customerSiteId,
      )

    formModel.siteName =
      site?.name
      ?? formModel.siteName
      ?? ''
  }

  const matchesLoadedCustomerSite = () => {
    const loaded = dailyReport.value

    return loaded != null
      && formModel.id === loaded.id
      && formModel.customerId
        === loaded.customerId
      && formModel.customerSiteId
        === loaded.customerSiteId
  }

  const resetForm = () => {
    applyingDetail.value = true
    saveError.value = ''
    paymentDateManuallyEdited.value = false
    preserveSavedPayrollItemsOnNextPreview = false
    existingReportCalculationPristine = false

    preparationDefaultsSequence += 1
    appliedPreparationDefaults = null
    preparationDefaultsMessage.value = ''

    Object.assign(
      formModel,
      createEmptyDailyReportForm(),
    )

    if (
      createParams.value?.employeeId
    ) {
      formModel.employeeId =
        createParams.value.employeeId
    }

    if (
      createParams.value?.workDate
    ) {
      formModel.workDate =
        createParams.value.workDate
    }

    applyingDetail.value = false

    calculateWorkTimes()
    recalculateEstimatedPay()
    schedulePayrollItemPreview()

    if (!createParams.value?.workDate) {
      const sequence = ++workDateSuggestionSequence
      void fetchDailyReportDateSuggestion(
        businessDateWithOffset(0), null, 'DAILY',
      ).then((suggestion) => {
        if (sequence === workDateSuggestionSequence && formModel.id === 0) {
          formModel.workDate = suggestion.workDate
        }
      }).catch(() => undefined)
    }
  }

  const applySuggestedPaymentDate = async () => {
    const contract = contractQuery.contract.value

    if (
      !visible.value
      || applyingDetail.value
      || formModel.id !== 0
      || paymentDateManuallyEdited.value
      || formModel.employeeId == null
      || contract?.employeeId !== formModel.employeeId
    ) {
      return
    }
    const paymentCycle = contract.paymentCycle
    if (!paymentCycle) return

    const sequence = ++paymentDateSuggestionSequence
    let suggested = calculateSuggestedPaymentDate(
      formModel.workDate,
      paymentCycle,
    )

    try {
      const response = await fetchDailyReportDateSuggestion(
        businessDateWithOffset(0), formModel.workDate, paymentCycle,
      )
      if (sequence !== paymentDateSuggestionSequence) return
      suggested = response.paymentDate
    } catch {
      // APIが利用できない場合も、日・週払いは日曜・お盆を後ろ倒し、
      // 月払いは土日・お盆を前倒しする互換値を使用する。
    }

    if (suggested && !paymentDateManuallyEdited.value) {
      formModel.paymentDate = suggested
    }
  }

  const applyPreparationDefaults = async () => {
    if (
      !visible.value
      || formModel.id !== 0
      || formModel.employeeId == null
      || !formModel.workDate.trim()
    ) {
      preparationDefaultsMessage.value = ''
      return
    }

    if (appliedPreparationDefaults) {
      const previous = appliedPreparationDefaults
      const previousValuesAreUnchanged =
        formModel.customerId === previous.customerId
        && formModel.customerSiteId === previous.customerSiteId
        && formModel.workDescription === previous.workDescription
        && formModel.vehicleArrangementType === previous.vehicleArrangementType
        && formModel.mileage === previous.mileage
        && formModel.passengerCount === previous.passengerCount

      if (
        previous.employeeId === formModel.employeeId
        && previous.workDate === formModel.workDate
      ) {
        return
      }

      if (!previousValuesAreUnchanged) {
        appliedPreparationDefaults = null
        preparationDefaultsMessage.value = ''
        return
      }

      applyingDetail.value = true
      try {
        formModel.customerId = null
        formModel.customerSiteId = null
        formModel.customerName = ''
        formModel.siteName = ''
        formModel.workDescription = ''
        formModel.vehicleArrangementType = 'NONE'
        formModel.vehicleUsedFlag = false
        formModel.mileage = 0
        formModel.passengerCount = 0
        await nextTick()
      } finally {
        applyingDetail.value = false
      }

      appliedPreparationDefaults = null
      preparationDefaultsMessage.value = ''
    }

    if (
      formModel.customerId != null
      || formModel.customerSiteId != null
      || formModel.workDescription.trim()
    ) {
      return
    }

    const employeeId = formModel.employeeId
    const workDate = formModel.workDate
    const sequence = ++preparationDefaultsSequence
    const defaults = await fetchDailyReportPreparationDefaults(
      workDate,
      employeeId,
    ).catch(() => null)

    if (
      sequence !== preparationDefaultsSequence
      || employeeId !== formModel.employeeId
      || workDate !== formModel.workDate
    ) {
      return
    }

    if (defaults == null || !defaults.available) {
      preparationDefaultsMessage.value = ''
      return
    }

    applyingPreparationDefaults.value = true
    applyingDetail.value = true
    try {
      formModel.customerId = defaults.customerId
      formModel.customerSiteId = defaults.customerSiteId
      formModel.customerName = defaults.customerName ?? ''
      formModel.siteName = defaults.siteName ?? ''
      formModel.workDescription = defaults.workDescription ?? ''
      formModel.vehicleArrangementType = defaults.vehicleArrangementType ?? 'NONE'
      formModel.vehicleUsedFlag = formModel.vehicleArrangementType !== 'NONE'
      formModel.mileage = defaults.mileage ?? 0
      formModel.passengerCount = formModel.vehicleArrangementType === 'EMPLOYEE'
        ? defaults.passengerCount ?? 0
        : 0
      appliedPreparationDefaults = {
        employeeId,
        workDate,
        customerId: defaults.customerId,
        customerSiteId: defaults.customerSiteId,
        workDescription: defaults.workDescription ?? '',
        vehicleArrangementType: formModel.vehicleArrangementType,
        mileage: formModel.mileage,
        passengerCount: formModel.passengerCount,
      }
      preparationDefaultsMessage.value =
        '現場配置・配車の顧客・現場・車両手配・備考を反映しました。顧客・現場の変更は「現場配置・配車」から行ってください。'
      await nextTick()
    } finally {
      applyingDetail.value = false
      applyingPreparationDefaults.value = false
    }
  }

  watch(
    () => visible.value,
    async opened => {
      if (!opened) {
        return
      }

      // ダイアログを開いた時点でだけ初期タブへ戻す。
      // 非同期の詳細取得完了後に戻すと、利用者が選択したタブを
      // 後から基本情報へ上書きしてしまうため、ここで先に確定する。
      activeTab.value = 'basic'

      await customerStore.load()

      if (!dailyReport.value) {
        resetForm()
      }
    },
    {
      immediate: true,
    },
  )

  watch(
    () => dailyReport.value,
    async value => {
      if (!visible.value) {
        return
      }

      await customerStore.load()

      if (!value) {
        resetForm()
        return
      }

      applyingDetail.value = true
      try {
        saveError.value = ''
        existingReportCalculationPristine = true

        if (payrollItemsPreviewTimer) {
          clearTimeout(payrollItemsPreviewTimer)
          payrollItemsPreviewTimer = undefined
        }
        if (estimatedPayPreviewTimer) {
          clearTimeout(estimatedPayPreviewTimer)
          estimatedPayPreviewTimer = undefined
        }
        payrollItemsPreviewSequence += 1
        estimatedPayPreviewSequence += 1

        Object.assign(
          formModel,
          toDailyReportForm(value),
        )
        preserveSavedPayrollItemsOnNextPreview = true

        formModel.holidayWorkHours =
          nvl(formModel.holidayWorkHours)

        formModel.billingHolidayUnitPrice =
          nvl(
            formModel
              .billingHolidayUnitPrice,
          )

        applyCustomerSnapshot()

        // Object.assignで変更された顧客・現場のwatchが処理されるまで
        // 詳細反映中として扱い、保存済みの現場と請求情報を消さない。
        await nextTick()
      } finally {
        applyingDetail.value = false
      }

      // 既存日報は保存時点の値を正として初期表示する。
      // 契約・ルールの現在値による再計算は、利用者が計算入力を
      // 実際に変更した時点から再開する。
      // 手当・控除は、通常項目を残高管理項目と誤認しないように
      // 入力可否・残高単位などの表示メタデータだけを再取得する。
      // merge時には保存済み金額を維持し、概算支給額も更新しない。
      void previewPayrollItems(true)
    },
    {
      immediate: true,
    },
  )

  watch(
    () => contractQuery.contract.value,
    () => {
      if (!visible.value) {
        return
      }

      if (!preserveSavedCalculation()) {
        recalculateEstimatedPay()
        scheduleEstimatedPayPreview()
      }
      applySuggestedPaymentDate()
    },
    {
      immediate: true,
    },
  )

  watch(
    () => [
      formModel.employeeId,
      formModel.workDate,
      formModel.id,
      contractQuery.contract.value?.employeeId,
      contractQuery.contract.value?.paymentCycle,
    ],
    applySuggestedPaymentDate,
  )

  watch(
    () => financeQuery.summary.value,
    summary => {
      if (
        !visible.value
        || !summary
      ) {
        return
      }

      formModel.loanBalance =
        summary.loanBalance ?? 0

      formModel.savingBalance =
        summary.savingBalance ?? 0

      formModel.monthlyLoanRepayment =
        summary.monthlyLoanRepayment
        ?? 0

      formModel.monthlySavingAmount =
        summary.monthlySavingAmount
        ?? 0

      if (formModel.id === 0) {
        // 日報には、その日に実際に受領した金額だけを入力する。
        // 月返済・月積立の予定額は参考情報として別項目に保持する。
        formModel.loanRepaymentAmount = 0
        formModel.savingAmount = 0
        formModel.savingWithdrawalAmount = 0
      }

      if (!preserveSavedCalculation()) {
        recalculateEstimatedPay()
      }
    },
    {
      immediate: true,
    },
  )

  watch(
    () => formModel.customerId,
    (
      customerId,
      oldCustomerId,
    ) => {
      const customer =
        customerStore.findCustomer(
          customerId,
        )

      formModel.customerName =
        customer?.name ?? ''

      if (applyingDetail.value) {
        return
      }

      if (matchesLoadedCustomerSite()) {
        return
      }

      if (
        customerId
        !== oldCustomerId
      ) {
        // 既存日報の初回読込では、未選択(null)から保存済み顧客へ
        // 復元される。これは利用者による顧客変更ではないため、
        // 保存済みの現場を初期化しない。
        if (
          formModel.id > 0
          && oldCustomerId == null
          && formModel.customerSiteId != null
        ) {
          return
        }

        formModel.customerSiteId = null
        formModel.siteName = ''

        clearBillingSelection()
      }
    },
    {
      // 詳細復元のObject.assign中に同期実行し、applyingDetailの
      // ガードが外れた後で保存済み現場を消さない。
      flush: 'sync',
    },
  )

  watch(
    () => formModel.customerSiteId,
    (
      siteId,
      oldSiteId,
    ) => {
      const site =
        customerStore.findSite(siteId)

      formModel.siteName =
        site?.name ?? ''

      if (applyingDetail.value) {
        return
      }

      if (matchesLoadedCustomerSite()) {
        return
      }

      if (siteId !== oldSiteId) {
        clearBillingSelection()
      }
    },
    {
      flush: 'sync',
    },
  )

  watch(
    () => formModel.vehicleArrangementType,
    arrangementType => {
      formModel.vehicleUsedFlag = arrangementType !== 'NONE'
      if (arrangementType !== 'EMPLOYEE') {
        formModel.passengerCount = 0
      }
      if (arrangementType === 'NONE') {
        formModel.mileage = 0
      }
    },
  )

  watch(
    () => [
      formModel.employeeId,
      formModel.workDate,
      formModel.id,
    ],
    () => {
      if (applyingPreparationDefaults.value) {
        return
      }
      void applyPreparationDefaults()
    },
  )

  watch(
    () => [
      formModel.workDate,
      formModel.startTime,
      formModel.endTime,
      formModel.breakMinutes,
      formModel.holidayPremiumEligible,
    ],
    calculateWorkTimes,
  )

  watch(
    () => [
      formModel.employeeId,
      formModel.workHours,
      formModel.overtimeHours,
      formModel.holidayWorkHours,
      formModel.allowanceAmount,
      formModel.deductionAmount,
      formModel.savingAmount,
      formModel.savingWithdrawalAmount,
      formModel.loanRepaymentAmount,
    ],
    () => {
      if (!beginCalculationInputEdit()) {
        return
      }
      recalculateEstimatedPay()
      scheduleEstimatedPayPreview()
    },
  )

  watch(
    () => [
      formModel.employeeId,
      formModel.workDate,
      formModel.paymentDate,
      formModel.customerId,
      formModel.customerSiteId,
      formModel.jobCode,
      formModel.siteRoleCode,
      formModel.workHours,
      formModel.overtimeHours,
      formModel.nightWorkHours,
      formModel.holidayWorkHours,
      formModel.vehicleUsedFlag,
      formModel.vehicleArrangementType,
      formModel.mileage,
      formModel.passengerCount,
      formModel.paidLeaveDays,
    ],
    () => {
      if (!beginCalculationInputEdit()) {
        return
      }
      schedulePayrollItemPreview()
    },
  )

  watch(
    () => formModel.deductions.map(
      item => item.balanceUnit === 'AMOUNT'
        ? `${item.masterId}:amount-managed`
        : `${item.masterId}:${item.quantity}`,
    ),
    () => {
      if (applyingPayrollPreview.value) {
        return
      }

      if (!beginCalculationInputEdit()) {
        return
      }

      schedulePayrollItemPreview()
    },
    {
      flush: 'sync',
    },
  )

  watch(
    () => formModel.allowances.map(
      item => item.balanceUnit === 'AMOUNT'
        ? `${item.masterId}:amount-managed`
        : `${item.masterId}:${item.quantity}`,
    ),
    () => {
      if (applyingPayrollPreview.value) {
        return
      }

      if (!beginCalculationInputEdit()) {
        return
      }

      schedulePayrollItemPreview()
    },
    {
      flush: 'sync',
    },
  )

  watch(
    () =>
      formModel.allowances.map(
        item => item.amount,
      ),
    () => {
      if (applyingPayrollPreview.value) {
        return
      }
      if (!beginCalculationInputEdit()) {
        return
      }
      formModel.allowanceAmount =
        formModel.allowances.reduce(
          (
            sum,
            item,
          ) =>
            sum
            + Number(
              item.amount ?? 0,
            ),
          0,
        )

      recalculateEstimatedPay()
      scheduleEstimatedPayPreview()
    },
    {
      deep: true,
      flush: 'sync',
    },
  )

  watch(
    () =>
      formModel.deductions.map(
        item => item.amount,
      ),
    () => {
      if (applyingPayrollPreview.value) {
        return
      }
      if (!beginCalculationInputEdit()) {
        return
      }
      formModel.deductionAmount =
        formModel.deductions.reduce(
          (
            sum,
            item,
          ) =>
            sum
            + Number(
              item.amount ?? 0,
            ),
          0,
        )

      recalculateEstimatedPay()
      scheduleEstimatedPayPreview()
    },
    {
      deep: true,
      flush: 'sync',
    },
  )

  watch(
    () => [
      formModel.paidLeaveDays,
      formModel.paidLeaveRemainingDays,
    ],
    () => {
      formModel
        .paidLeaveRemainingAfterUsedDays =
          nvl(
            formModel
              .paidLeaveRemainingDays,
          )
          - nvl(
            formModel.paidLeaveDays,
          )
    },
    {
      immediate: true,
    },
  )

  const isEdit = computed(
    () => formModel.id > 0,
  )

  const tabs: Array<{
    label: string
    value: DailyReportTab
  }> = [
    {
      label: '基本情報',
      value: 'basic',
    },
    {
      label: '車両情報',
      value: 'vehicle',
    },
    {
      label: '請求情報',
      value: 'billing',
    },
    {
      label: '手当',
      value: 'allowance',
    },
    {
      label: '控除',
      value: 'deduction',
    },
    {
      label: '貯蓄・借入',
      value: 'finance',
    },
  ]

  const close = () => {
    visible.value = false
  }

  const save = () => {
    saveError.value = ''

    if (
      formModel.customerSiteId != null
      && !formModel.jobCode.trim()
    ) {
      activeTab.value = 'billing'
      saveError.value =
        '現場に対応する職種を選択してください。顧客管理に請求単価がない場合は、先に請求単価を登録してください。'
      return
    }

    formModel.allowanceAmount =
      formModel.allowances.reduce(
        (
          sum,
          item,
        ) =>
          sum
          + Number(
            item.amount ?? 0,
          ),
        0,
      )

    formModel.deductionAmount =
      formModel.deductions.reduce(
        (
          sum,
          item,
        ) =>
          sum
          + Number(
            item.amount ?? 0,
          ),
        0,
      )

    formModel.holidayWorkHours =
      nvl(formModel.holidayWorkHours)

    if (!preserveSavedCalculation()) {
      recalculateEstimatedPay()
    }
    applyCustomerSnapshot()

    if (
      formModel.customerSiteId
      != null
    ) {
      applyBillingRatePreview()
    } else {
      clearBillingSelection()
    }

    emitSave({
      ...formModel,
    })
  }

  const remove = () => {
    emitDelete({
      ...formModel,
    })
  }

  const leftFooterItems = computed<
    ToolbarItem[]
  >(() => {
    const items: ToolbarItem[] = []

    if (isEdit.value) {
      items.push({
        type: 'button',
        label: '削除',
        intent: 'danger',
        onClick: remove,
      })
    }

    return items
  })

  const rightFooterItems = computed<
    ToolbarItem[]
  >(() => [
      {
        type: 'button',
        label: '閉じる',
        intent: 'secondary',
        onClick: close,
      },
      {
        type: 'button',
        label: '保存',
        intent: 'primary',
        disabled:
          payrollItemsLoading.value
          || billingRateLoading.value,
        onClick: save,
      },
    ])

  return {
    activeTab,
    formModel,
    isEdit,

    tabs,
    fields,
    vehicleFields,
    billingFields,
    financeFields,

    schema: dailyReportSchema,
    leftFooterItems,
    rightFooterItems,

    billingRateLoading,
    payrollItemsLoading,
    payrollItemsError,
    preparationDefaultsMessage,
    saveError,

    hasActiveLoan,
    hasActiveSaving,

    applicableSiteBillingRates:
      applicableBillingRates,

    selectedApplicableBillingRate,

    jobOptions,
    siteRoleOptions,
  }
}
