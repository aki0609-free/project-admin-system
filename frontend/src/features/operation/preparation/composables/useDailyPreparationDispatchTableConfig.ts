import { computed, type Ref } from 'vue'
import type {
  SimpleTableColumnDef,
  SimpleTableEditableRow,
} from '@/shared/components/table/simple_table/types/item/types'
import { createSimpleTableFilterRules } from '@/shared/components/table/simple_table/utils/createSimpleTableFilterRules'
import type { DailyPreparationDispatchResponse } from '../types/dailyPreparationApiTypes'
import type { DailyPreparationAssignmentTableRow } from './useDailyPreparationAssignmentTableConfig'

export type DailyPreparationDispatchTableRow = SimpleTableEditableRow & {
  id: number
  dispatchId: number | null

  customerId: number | null
  customerSiteId: number | null

  customerName: string
  siteName: string
  distanceFromCompanyKm: number

  vehicleCount: number
  otherAmount: number
  note: string

  _isNew: boolean
  _isUpdated: boolean
  _isDeleted: boolean

  raw: DailyPreparationDispatchResponse | null
}

export const useDailyPreparationDispatchTableConfig = (
  rows: Ref<DailyPreparationDispatchTableRow[]>,
) => {
  const columns = computed<SimpleTableColumnDef<DailyPreparationDispatchTableRow>[]>(() => [
    {
      title: '顧客',
      key: 'customerName',
      width: '200px',
      editable: false,
      type: 'text',
      filter: { type: 'text' },
    },
    {
      title: '現場',
      key: 'siteName',
      width: '200px',
      editable: false,
      type: 'text',
      filter: { type: 'text' },
    },
    {
      title: '距離km',
      key: 'distanceFromCompanyKm',
      width: '200px',
      editable: true,
      type: 'number',
      min: 0,
      step: 0.1,
      suffix: 'km',
      filter: { type: 'number' },
    },
    {
      title: '会社手配台数（計画）',
      key: 'vehicleCount',
      width: '200px',
      editable: true,
      type: 'number',
      min: 0,
      step: 1,
      filter: { type: 'number' },
    },
    {
      title: 'その他金額',
      key: 'otherAmount',
      width: '180px',
      editable: true,
      type: 'number',
      step: 1,
      filter: { type: 'number' },
    },
    {
      title: '備考',
      key: 'note',
      width: '200px',
      editable: true,
      type: 'text',
      filter: { type: 'text' },
    },
  ])

  const filterRules = computed(() =>
    createSimpleTableFilterRules<DailyPreparationDispatchTableRow>(columns.value),
  )

  return {
    rows,
    columns,
    filterRules,
  }
}

export const createDispatchRowsFromAssignments = (
  assignmentRows: DailyPreparationAssignmentTableRow[],
  dispatches: DailyPreparationDispatchResponse[],
  currentRows: DailyPreparationDispatchTableRow[] = [],
  getDistanceFromSiteId: (siteId: number | null) => number = () => 0,
): DailyPreparationDispatchTableRow[] => {
  const dispatchMap = new Map<number, DailyPreparationDispatchResponse>()
  const currentMap = new Map<number, DailyPreparationDispatchTableRow>()
  const assignmentSiteMap = new Map<number, DailyPreparationAssignmentTableRow>()

  dispatches.forEach((dispatch) => {
    if (dispatch.customerSiteId != null) {
      dispatchMap.set(dispatch.customerSiteId, dispatch)
    }
  })

  currentRows.forEach((row) => {
    if (row.customerSiteId != null) {
      currentMap.set(row.customerSiteId, row)
    }
  })

  assignmentRows.forEach((assignment) => {
    if (assignment.customerId == null) return
    if (assignment.customerSiteId == null) return

    if (!assignmentSiteMap.has(assignment.customerSiteId)) {
      assignmentSiteMap.set(assignment.customerSiteId, assignment)
    }
  })

  return Array.from(assignmentSiteMap.values()).map((assignment) => {
    const siteId = assignment.customerSiteId
    const dispatch = siteId != null ? dispatchMap.get(siteId) ?? null : null
    const current = siteId != null ? currentMap.get(siteId) ?? null : null

    const distance =
      dispatch?.distanceFromCompanyKm ??
      current?.distanceFromCompanyKm ??
      getDistanceFromSiteId(siteId)

    const currentDiffersFromSaved = Boolean(
      dispatch
      && current
      && (
        current.distanceFromCompanyKm !== dispatch.distanceFromCompanyKm
        || current.vehicleCount !== dispatch.vehicleCount
        || current.otherAmount !== dispatch.otherAmount
        || current.note !== (dispatch.note ?? '')
      ),
    )

    return {
      id: dispatch?.id ?? current?.id ?? -Number(`${siteId}${assignment.employeeId}`),

      dispatchId: dispatch?.id ?? current?.dispatchId ?? null,

      customerId: assignment.customerId,
      customerSiteId: assignment.customerSiteId,

      customerName: assignment.customerName,
      siteName: assignment.siteName,
      distanceFromCompanyKm: distance ?? 0,

      vehicleCount: current?.vehicleCount ?? dispatch?.vehicleCount ?? 0,
      otherAmount: current?.otherAmount ?? dispatch?.otherAmount ?? 0,
      note: current?.note ?? dispatch?.note ?? '',

      // 再取得でサーバーIDが返った行は保存済みである。
      // 編集中の値は維持しつつ、「IDあり・新規行」の矛盾状態を作らない。
      _isNew: dispatch == null && (current?._isNew ?? false),
      _isUpdated:
        current?._isUpdated
        || Boolean(current?._isNew && currentDiffersFromSaved),
      _isDeleted: current?._isDeleted ?? false,

      raw: dispatch,
    }
  })
}
