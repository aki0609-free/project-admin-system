import { computed, type Ref } from 'vue'
import type {
  SimpleTableColumnDef,
  SimpleTableEditableRow,
} from '@/shared/components/table/simple_table/types/item/types'
import { createSimpleTableFilterRules } from '@/shared/components/table/simple_table/utils/createSimpleTableFilterRules'
import { formatYearMonthDay } from '@/shared/utils/DateUtils'
import { normalizeTimeHHmm } from '@/shared/utils/TimeUtils'
import type { DailyPaymentReportDetailResponse } from '../types/dailyPaymentApiTypes'

export type DailyPaymentTableRow = SimpleTableEditableRow & {
  id: number
  workDate: string
  paymentDate: string
  employeeCode: string
  employeeName: string
  customerName: string
  siteName: string
  jobName: string
  workDescription: string
  startTime: string
  endTime: string
  breakMinutes: number
  workHours: number
  overtimeHours: number
  nightWorkHours: number
  holidayWorkHours: number
  normalPayAmount: number
  overtimePayAmount: number
  nightPayAmount: number
  holidayPayAmount: number
  allowanceAmount: number
  deductionAmount: number
  loanRepaymentAmount: number
  savingAmount: number
  savingWithdrawalAmount: number
  estimatedGrossPayAmount: number
  estimatedNetPayAmount: number
  vehicleArrangementText: string
  mileage: number
  passengerCount: number
  raw?: DailyPaymentReportDetailResponse
}

const vehicleArrangementLabels: Record<DailyPaymentReportDetailResponse['vehicleArrangementType'], string> = {
  NONE: '車両なし',
  COMPANY: '会社手配',
  EMPLOYEE: '社員手配',
  PASSENGER: '同乗者',
}

const money = (value: unknown): string =>
  `${Number(value ?? 0).toLocaleString()}円`

const duration = (value: unknown): string => {
  const totalMinutes = Math.round(Number(value ?? 0) * 60)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = Math.abs(totalMinutes % 60)
  return `${hours}:${String(minutes).padStart(2, '0')}`
}

const minutesDuration = (value: unknown): string => {
  const totalMinutes = Math.round(Number(value ?? 0))
  const hours = Math.floor(totalMinutes / 60)
  const minutes = Math.abs(totalMinutes % 60)
  return `${hours}:${String(minutes).padStart(2, '0')}`
}

export const createDailyPaymentRows = (
  details: DailyPaymentReportDetailResponse[],
): DailyPaymentTableRow[] =>
  details.map(detail => ({
    id: detail.reportId,
    workDate: detail.workDate,
    paymentDate: detail.paymentDate,
    employeeCode: detail.employeeCode,
    employeeName: detail.employeeName,
    customerName: detail.customerName ?? '',
    siteName: detail.siteName ?? '',
    jobName: detail.jobName ?? '',
    workDescription: detail.workDescription ?? '',
    startTime: detail.startTime ?? '',
    endTime: detail.endTime ?? '',
    breakMinutes: Number(detail.breakMinutes ?? 0),
    workHours: Number(detail.workHours ?? 0),
    overtimeHours: Number(detail.overtimeHours ?? 0),
    nightWorkHours: Number(detail.nightWorkHours ?? 0),
    holidayWorkHours: Number(detail.holidayWorkHours ?? 0),
    normalPayAmount: Number(detail.normalPayAmount ?? 0),
    overtimePayAmount: Number(detail.overtimePayAmount ?? 0),
    nightPayAmount: Number(detail.nightPayAmount ?? 0),
    holidayPayAmount: Number(detail.holidayPayAmount ?? 0),
    allowanceAmount: Number(detail.allowanceAmount ?? 0),
    deductionAmount: Number(detail.deductionAmount ?? 0),
    loanRepaymentAmount: Number(detail.loanRepaymentAmount ?? 0),
    savingAmount: Number(detail.savingAmount ?? 0),
    savingWithdrawalAmount: Number(detail.savingWithdrawalAmount ?? 0),
    estimatedGrossPayAmount: Number(detail.estimatedGrossPayAmount ?? 0),
    estimatedNetPayAmount: Number(detail.estimatedNetPayAmount ?? 0),
    vehicleArrangementText: vehicleArrangementLabels[detail.vehicleArrangementType] ?? '',
    mileage: Number(detail.mileage ?? 0),
    passengerCount: Number(detail.passengerCount ?? 0),
    raw: detail,
  }))

export const createDailyPaymentSummaryRow = (
  rows: DailyPaymentTableRow[],
  paymentDate: string,
): Partial<Record<keyof DailyPaymentTableRow, unknown>> => {
  const sum = (key: keyof DailyPaymentTableRow): number =>
    rows.reduce((total, row) => total + Number(row[key] ?? 0), 0)

  return {
    workDate: '合計',
    paymentDate,
    breakMinutes: sum('breakMinutes'),
    workHours: sum('workHours'),
    overtimeHours: sum('overtimeHours'),
    nightWorkHours: sum('nightWorkHours'),
    holidayWorkHours: sum('holidayWorkHours'),
    normalPayAmount: sum('normalPayAmount'),
    overtimePayAmount: sum('overtimePayAmount'),
    nightPayAmount: sum('nightPayAmount'),
    holidayPayAmount: sum('holidayPayAmount'),
    allowanceAmount: sum('allowanceAmount'),
    deductionAmount: sum('deductionAmount'),
    loanRepaymentAmount: sum('loanRepaymentAmount'),
    savingAmount: sum('savingAmount'),
    savingWithdrawalAmount: sum('savingWithdrawalAmount'),
    estimatedGrossPayAmount: sum('estimatedGrossPayAmount'),
    estimatedNetPayAmount: sum('estimatedNetPayAmount'),
  }
}

export const useDailyPaymentTableConfig = (
  rows: Ref<DailyPaymentTableRow[]>,
) => {
  const columns = computed<SimpleTableColumnDef<DailyPaymentTableRow>[]>(() => [
    { title: '勤務日', key: 'workDate', width: '140px', filter: { type: 'date' }, formatter: value => value === '合計' ? '合計' : formatYearMonthDay(String(value)) },
    { title: '支払日', key: 'paymentDate', width: '140px', filter: { type: 'date' }, formatter: value => formatYearMonthDay(String(value)) },
    { title: '社員コード', key: 'employeeCode', width: '130px', filter: { type: 'text' } },
    { title: '氏名', key: 'employeeName', width: '160px', filter: { type: 'text' } },
    { title: '会社', key: 'customerName', width: '200px', filter: { type: 'text' } },
    { title: '現場名', key: 'siteName', width: '200px', filter: { type: 'text' } },
    { title: '職種', key: 'jobName', width: '160px', filter: { type: 'text' } },
    { title: '開始', key: 'startTime', width: '90px', filter: { type: 'text' }, formatter: value => normalizeTimeHHmm(String(value)) },
    { title: '終了', key: 'endTime', width: '90px', filter: { type: 'text' }, formatter: value => normalizeTimeHHmm(String(value)) },
    { title: '休憩', key: 'breakMinutes', width: '90px', filter: { type: 'number' }, formatter: minutesDuration },
    { title: '通常時間', key: 'workHours', width: '110px', filter: { type: 'number' }, formatter: duration },
    { title: '早出・残業', key: 'overtimeHours', width: '110px', filter: { type: 'number' }, formatter: duration },
    { title: '深夜', key: 'nightWorkHours', width: '90px', filter: { type: 'number' }, formatter: duration },
    { title: '休日', key: 'holidayWorkHours', width: '90px', filter: { type: 'number' }, formatter: duration },
    { title: '通常賃金', key: 'normalPayAmount', width: '120px', filter: { type: 'number' }, formatter: money },
    { title: '残業賃金', key: 'overtimePayAmount', width: '120px', filter: { type: 'number' }, formatter: money },
    { title: '深夜賃金', key: 'nightPayAmount', width: '120px', filter: { type: 'number' }, formatter: money },
    { title: '休日賃金', key: 'holidayPayAmount', width: '120px', filter: { type: 'number' }, formatter: money },
    { title: '手当合計', key: 'allowanceAmount', width: '120px', filter: { type: 'number' }, formatter: money },
    { title: '控除合計', key: 'deductionAmount', width: '120px', filter: { type: 'number' }, formatter: money },
    { title: '借入返済', key: 'loanRepaymentAmount', width: '120px', filter: { type: 'number' }, formatter: money },
    { title: '貯蓄', key: 'savingAmount', width: '110px', filter: { type: 'number' }, formatter: money },
    { title: '引出', key: 'savingWithdrawalAmount', width: '110px', filter: { type: 'number' }, formatter: money },
    { title: '概算総支給額', key: 'estimatedGrossPayAmount', width: '140px', filter: { type: 'number' }, formatter: money },
    { title: '概算差引支給額', key: 'estimatedNetPayAmount', width: '150px', filter: { type: 'number' }, formatter: money },
    {
      title: '車両手配',
      key: 'vehicleArrangementText',
      width: '120px',
      filter: { type: 'select' },
      enumOptions: Object.values(vehicleArrangementLabels).map(value => ({
        title: value,
        value,
      })),
    },
    { title: '走行距離', key: 'mileage', width: '110px', filter: { type: 'number' }, formatter: value => `${Number(value ?? 0).toLocaleString()}km` },
    { title: '同乗者数', key: 'passengerCount', width: '100px', filter: { type: 'number' }, formatter: value => `${Number(value ?? 0).toLocaleString()}人` },
    { title: '備考', key: 'workDescription', width: '260px', overflow: 'wrap', filter: { type: 'text' } },
  ])

  const filterRules = computed(() =>
    createSimpleTableFilterRules<DailyPaymentTableRow>(columns.value),
  )

  return {
    rows,
    columns,
    filterRules,
  }
}
