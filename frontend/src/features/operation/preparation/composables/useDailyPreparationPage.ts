import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import type { ToolbarItem } from '@/shared/components/toolbar/types/types'
import { useEmployeesQuery } from '@/features/employees/api/useEmployeesQuery'
import { useDailyPreparationQuery } from '../api/useDailyPreparationQuery'
import { useCreateDailyPreparationMutation } from '../api/useCreateDailyPreparationMutation'
import { useBulkSaveDailyPreparationAssignmentsMutation } from '../api/useBulkSaveDailyPreparationAssignmentMutation'
import { useBulkSaveDailyPreparationDispatchesMutation } from '../api/useBulkSaveDailyPreparationDispatchMutation'
import type {
  DailyPreparationAssignmentBulkSaveItemRequest,
  DailyPreparationDispatchBulkSaveItemRequest,
  DailyPreparationResponse,
} from '../types/dailyPreparationApiTypes'
import {
  createAssignmentRows,
  type DailyPreparationAssignmentTableRow,
} from './useDailyPreparationAssignmentTableConfig'
import {
  createDispatchRowsFromAssignments,
  type DailyPreparationDispatchTableRow,
} from './useDailyPreparationDispatchTableConfig'
import { useCustomerMasterStore } from '@/features/customer/store/useCustomerMasterStore'
import { businessDateWithOffset } from '@/shared/utils/DateUtils'

export const UNSAVED_CHANGES_MESSAGE =
  '保存していない変更があります。変更を破棄して移動しますか？'

export const canDiscardUnsavedChanges = (
  hasUnsavedChanges: boolean,
  confirmDiscard: (message: string) => boolean = (message) => window.confirm(message),
) => !hasUnsavedChanges || confirmDiscard(UNSAVED_CHANGES_MESSAGE)

const toNullableNumber = (value: unknown): number | null => {
  if (value == null || value === '') return null

  const num = Number(value)
  return Number.isNaN(num) ? null : num
}

export const hasAssignmentValue = (row: DailyPreparationAssignmentTableRow) =>
  row.customerId != null || row.customerSiteId != null || row.workDescription.trim() !== ''
  || row.vehicleArrangementType !== 'NONE' || row.passengerCount > 0

export const resetAssignmentRowValues = (row: DailyPreparationAssignmentTableRow) => {
  row.customerId = null
  row.customerSiteId = null
  row.customerName = ''
  row.siteName = ''
  row.vehicleArrangementType = 'NONE'
  row.passengerCount = 0
  row.workDescription = ''

  if (row.assignmentId == null) {
    row._isNew = false
    row._isUpdated = false
    row._isDeleted = false
    return
  }

  row._isNew = false
  row._isUpdated = false
  row._isDeleted = true
}

export const preparationForTargetDate = (
  preparation: DailyPreparationResponse | null,
  targetDate: string,
) => preparation?.targetDate === targetDate ? preparation : null

const hasDispatchValue = (row: DailyPreparationDispatchTableRow) =>
  row.customerId != null && row.customerSiteId != null

export const buildAssignmentSaveItems = (
  rows: DailyPreparationAssignmentTableRow[],
): DailyPreparationAssignmentBulkSaveItemRequest[] =>
  rows
    .filter((row) => row._isNew || row._isUpdated || row._isDeleted)
    .map((row) => ({
      id: row.assignmentId,
      employeeId: row.employeeId,
      customerId: row.customerId,
      customerSiteId: row.customerSiteId,
      vehicleArrangementType: row.vehicleArrangementType,
      passengerCount: row.vehicleArrangementType === 'EMPLOYEE' ? row.passengerCount : 0,
      workDescription: row.workDescription.trim() || null,
      isNew: row._isNew,
      isUpdated: row._isUpdated,
      isDeleted: row._isDeleted,
    }))

export const buildDispatchSaveItems = (
  rows: DailyPreparationDispatchTableRow[],
): DailyPreparationDispatchBulkSaveItemRequest[] =>
  rows
    .filter((row) => row._isNew || row._isUpdated || row._isDeleted)
    .map((row) => ({
      id: row.dispatchId,
      customerId: row.customerId,
      customerSiteId: row.customerSiteId,
      distanceFromCompanyKm: row.distanceFromCompanyKm,
      vehicleCount: row.vehicleCount,
      otherAmount: row.otherAmount,
      note: row.note.trim() || null,
      isNew: row._isNew,
      isUpdated: row._isUpdated,
      isDeleted: row._isDeleted,
    }))

export const useDailyPreparationPage = () => {
  const targetDate = ref(businessDateWithOffset(-1))
  const activeTab = ref<'assignments' | 'dispatches' | 'reports'>('assignments')

  const assignmentRows = ref<DailyPreparationAssignmentTableRow[]>([])
  const dispatchRows = ref<DailyPreparationDispatchTableRow[]>([])
  const saving = ref(false)

  const employeesQuery = useEmployeesQuery()
  const customerStore = useCustomerMasterStore()

  const preparationQuery = useDailyPreparationQuery(targetDate)
  const createPreparationMutation = useCreateDailyPreparationMutation()
  const bulkSaveAssignmentsMutation = useBulkSaveDailyPreparationAssignmentsMutation()
  const bulkSaveDispatchesMutation = useBulkSaveDailyPreparationDispatchesMutation()

  const preparation = computed(() => preparationQuery.preparation.value)

  const activePreparation = computed(() =>
    preparationForTargetDate(preparation.value, targetDate.value),
  )

  const ensurePreparation = async (): Promise<DailyPreparationResponse> => {
    if (activePreparation.value) return activePreparation.value

    return (await createPreparationMutation.mutateAsync({
      targetDate: targetDate.value,
      note: null,
    })) as DailyPreparationResponse
  }

  const getDistanceFromSiteId = (siteId: number | null): number => {
    const site = customerStore.findSite(siteId)
    return site?.distanceFromCompanyKm ?? 0
  }

  const rebuildDispatchRows = () => {
    dispatchRows.value = createDispatchRowsFromAssignments(
      assignmentRows.value,
      activePreparation.value?.dispatches ?? [],
      dispatchRows.value,
      getDistanceFromSiteId,
    )
  }

  watch(
    () => targetDate.value,
    async () => {
      // 別日の編集中データを次の日付へ持ち越さない。
      assignmentRows.value = []
      dispatchRows.value = []
      await customerStore.load()
    },
    { immediate: true },
  )

  watch(
    () => [
      targetDate.value,
      employeesQuery.employees.value,
      activePreparation.value?.assignments,
    ],
    () => {
      assignmentRows.value = createAssignmentRows(
        employeesQuery.employees.value,
        activePreparation.value?.assignments ?? [],
      )

      rebuildDispatchRows()
    },
    { deep: true, immediate: true },
  )

  watch(
    () => activePreparation.value?.dispatches,
    () => {
      rebuildDispatchRows()
    },
    { deep: true, immediate: true },
  )

  const markAssignmentRowState = (row: DailyPreparationAssignmentTableRow) => {
    if (row.assignmentId == null) {
      row._isNew = hasAssignmentValue(row)
      row._isUpdated = false
      row._isDeleted = false
      return
    }

    if (!hasAssignmentValue(row)) {
      row._isDeleted = true
      row._isUpdated = false
      row._isNew = false
      return
    }

    row._isUpdated = true
    row._isDeleted = false
    row._isNew = false
  }

  const markDispatchRowState = (row: DailyPreparationDispatchTableRow) => {
    if (row.dispatchId == null) {
      row._isNew = hasDispatchValue(row)
      row._isUpdated = false
      row._isDeleted = false
      return
    }

    if (!hasDispatchValue(row)) {
      row._isDeleted = true
      row._isUpdated = false
      row._isNew = false
      return
    }

    row._isUpdated = true
    row._isDeleted = false
    row._isNew = false
  }

  const handleAssignmentCellUpdate = ({
    id,
    field,
    value,
  }: {
    id: number
    field: keyof DailyPreparationAssignmentTableRow
    value: unknown
  }) => {
    const row = assignmentRows.value.find((item) => item.id === id)
    if (!row) return

    if (field === 'customerId') {
      const customerId = toNullableNumber(value)

      row.customerId = customerId

      const customer = customerStore.findCustomer(customerId)
      row.customerName = customer?.name ?? ''

      row.customerSiteId = null
      row.siteName = ''

      markAssignmentRowState(row)
      rebuildDispatchRows()
      return
    }

    if (field === 'customerSiteId') {
      const siteId = toNullableNumber(value)

      row.customerSiteId = siteId

      const site = customerStore.findSite(siteId)
      row.siteName = site?.name ?? ''

      if (site?.customerId != null) {
        row.customerId = site.customerId

        const customer = customerStore.findCustomer(site.customerId)
        row.customerName = customer?.name ?? ''
      }

      markAssignmentRowState(row)
      rebuildDispatchRows()
      return
    }

    if (field === 'workDescription') {
      row.workDescription = String(value ?? '')

      markAssignmentRowState(row)
      rebuildDispatchRows()
      return
    }

    if (field === 'vehicleArrangementType') {
      row.vehicleArrangementType = String(value ?? 'NONE') as DailyPreparationAssignmentTableRow['vehicleArrangementType']
      if (row.vehicleArrangementType !== 'EMPLOYEE') row.passengerCount = 0
      markAssignmentRowState(row)
      return
    }

    if (field === 'passengerCount') {
      row.passengerCount = row.vehicleArrangementType === 'EMPLOYEE'
        ? Math.max(0, Number(value ?? 0))
        : 0
      markAssignmentRowState(row)
      return
    }

    ;(row[field] as unknown) = value

    markAssignmentRowState(row)
    rebuildDispatchRows()
  }

  const handleDispatchCellUpdate = ({
    id,
    field,
    value,
  }: {
    id: number
    field: keyof DailyPreparationDispatchTableRow
    value: unknown
  }) => {
    const row = dispatchRows.value.find((item) => item.id === id)
    if (!row) return

    if (field === 'vehicleCount') {
      row.vehicleCount = Number(value ?? 0)
      markDispatchRowState(row)
      return
    }

    if (field === 'distanceFromCompanyKm') {
      row.distanceFromCompanyKm = Math.max(0, Number(value ?? 0))
      markDispatchRowState(row)
      return
    }

    if (field === 'otherAmount') {
      row.otherAmount = Number(value ?? 0)
      markDispatchRowState(row)
      return
    }

    if (field === 'note') {
      row.note = String(value ?? '')
      markDispatchRowState(row)
      return
    }
  }

  const resetAssignmentRow = (id: number) => {
    const row = assignmentRows.value.find((item) => item.id === id)
    if (!row || !hasAssignmentValue(row)) return

    resetAssignmentRowValues(row)
    rebuildDispatchRows()
  }

  const saveAssignments = async (
    currentPreparation: DailyPreparationResponse,
    items: DailyPreparationAssignmentBulkSaveItemRequest[],
  ) => {
    if (items.length === 0) return

    await bulkSaveAssignmentsMutation.mutateAsync({
      preparationId: currentPreparation.id,
      items,
    })
  }

  const saveDispatches = async (
    currentPreparation: DailyPreparationResponse,
    items: DailyPreparationDispatchBulkSaveItemRequest[],
  ) => {
    if (items.length === 0) return

    await bulkSaveDispatchesMutation.mutateAsync({
      preparationId: currentPreparation.id,
      items,
    })
  }

  const save = async () => {
    if (saving.value) return

    // 初回作成の再取得で編集中の行が置き換わっても失われないよう、
    // ヘッダー作成より先に保存内容を固定する。
    const assignmentItems = buildAssignmentSaveItems(assignmentRows.value)
    const dispatchItems = buildDispatchSaveItems(dispatchRows.value)

    if (assignmentItems.length === 0 && dispatchItems.length === 0) return

    saving.value = true
    try {
      // 初回保存でも配置ヘッダーは一度だけ作成し、同じIDを後続処理へ渡す。
      // 従業員配置・再取得・現場配車保存を直列化し、二重送信を防ぐ。
      const currentPreparation = await ensurePreparation()
      await saveAssignments(currentPreparation, assignmentItems)
      await saveDispatches(currentPreparation, dispatchItems)

      await preparationQuery.refetch()
    } finally {
      saving.value = false
    }
  }

  const hasDirtyRows = computed(
    () =>
      assignmentRows.value.some((row) => row._isNew || row._isUpdated || row._isDeleted) ||
      dispatchRows.value.some((row) => row._isNew || row._isUpdated || row._isDeleted),
  )

  const canLeave = () => !saving.value && canDiscardUnsavedChanges(hasDirtyRows.value)

  const guardedTargetDate = computed({
    get: () => targetDate.value,
    set: (nextTargetDate: string) => {
      if (
        nextTargetDate === targetDate.value ||
        !canLeave()
      ) return

      targetDate.value = nextTargetDate
    },
  })

  const handleBeforeUnload = (event: BeforeUnloadEvent) => {
    if (!saving.value && !hasDirtyRows.value) return

    event.preventDefault()
    event.returnValue = ''
  }

  onMounted(() => window.addEventListener('beforeunload', handleBeforeUnload))
  onBeforeUnmount(() => window.removeEventListener('beforeunload', handleBeforeUnload))

  onBeforeRouteLeave(canLeave)

  const leftToolbarItems = computed<ToolbarItem[]>(() => [
    {
      type: 'button',
      label: activeTab.value === 'assignments' ? '従業員配置保存' : '現場配車保存',
      color: 'success',
      visible: activeTab.value !== 'reports',
      disabled: !hasDirtyRows.value || saving.value,
      onClick: save,
    },
  ])

  return {
    targetDate: guardedTargetDate,
    saving,
    activeTab,
    tabs: [
      { label: '従業員配置', value: 'assignments' },
      { label: '現場配車', value: 'dispatches' },
      { label: '帳票', value: 'reports' },
    ],

    employeesQuery,
    preparationQuery,
    preparation,

    assignmentRows,
    dispatchRows,

    leftToolbarItems,

    handleAssignmentCellUpdate,
    resetAssignmentRow,
    handleDispatchCellUpdate,
  }
}
