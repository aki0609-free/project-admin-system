import { computed, type Ref } from 'vue'
import type {
  SimpleTableColumnDef,
  SimpleTableEditableRow,
} from '@/shared/components/table/simple_table/types/item/types'
import { createSimpleTableFilterRules } from '@/shared/components/table/simple_table/utils/createSimpleTableFilterRules'
import { formatYearMonthDay } from '@/shared/utils/DateUtils'
import type { MonthlyPaymentDetailResponse } from '../types/monthlyPaymentDetailTypes'

export type MonthlyPaymentTableRow = SimpleTableEditableRow & {
  id: number
  employeeCode: string
  employeeName: string
  paymentDate: string
  workDayCount: number
  workHours: number
  overtimeHours: number
  nightWorkHours: number
  basicSalary: number
  allowanceTotal: number
  grossAmount: number
  healthInsurance: number
  childCareContribution: number
  pensionInsurance: number
  employmentInsurance: number
  socialInsuranceTotal: number
  incomeTax: number
  residentTax: number
  taxableAmount: number
  legalDeductionTotal: number
  otherDeductionTotal: number
  deductionTotal: number
  advancePaymentAmount: number
  legalDepositRefundAmount: number
  netPaymentAmount: number
  calculationStatus: string
  calculationErrorCode: string
  raw?: MonthlyPaymentDetailResponse
}

const money = (value: unknown): string =>
  `${Number(value ?? 0).toLocaleString()}円`

const duration = (value: unknown): string => {
  const totalMinutes = Math.round(Number(value ?? 0) * 60)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = Math.abs(totalMinutes % 60)
  return `${hours}:${String(minutes).padStart(2, '0')}`
}

const calculationStatusOptions = [
  { title: '計算可能', value: '計算可能' },
  { title: '計算未準備', value: '計算未準備' },
]

export const createMonthlyPaymentRows = (
  details: MonthlyPaymentDetailResponse[],
): MonthlyPaymentTableRow[] =>
  details.map(detail => ({
    id: detail.employeeId,
    employeeCode: detail.employeeCode,
    employeeName: detail.employeeName,
    paymentDate: detail.paymentDate ?? '',
    workDayCount: Number(detail.workDayCount ?? 0),
    workHours: Number(detail.workHours ?? 0),
    overtimeHours: Number(detail.overtimeHours ?? 0),
    nightWorkHours: Number(detail.nightWorkHours ?? 0),
    basicSalary: Number(detail.basicSalary ?? 0),
    allowanceTotal: Number(detail.allowanceTotal ?? 0),
    grossAmount: Number(detail.grossAmount ?? 0),
    healthInsurance: Number(detail.healthInsurance ?? 0),
    childCareContribution: Number(detail.childCareContribution ?? 0),
    pensionInsurance: Number(detail.pensionInsurance ?? 0),
    employmentInsurance: Number(detail.employmentInsurance ?? 0),
    socialInsuranceTotal: Number(detail.socialInsuranceTotal ?? 0),
    incomeTax: Number(detail.incomeTax ?? 0),
    residentTax: Number(detail.residentTax ?? 0),
    taxableAmount: Number(detail.taxableAmount ?? 0),
    legalDeductionTotal: Number(detail.legalDeductionTotal ?? 0),
    otherDeductionTotal: Number(detail.otherDeductionTotal ?? 0),
    deductionTotal: Number(detail.deductionTotal ?? 0),
    advancePaymentAmount: Number(detail.advancePaymentAmount ?? 0),
    legalDepositRefundAmount: Number(detail.legalDepositRefundAmount ?? 0),
    netPaymentAmount: Number(detail.netPaymentAmount ?? 0),
    calculationStatus: detail.calculationReady ? '計算可能' : '計算未準備',
    calculationErrorCode: detail.calculationErrorCode ?? '',
    raw: detail,
  }))

export const createMonthlyPaymentSummaryRow = (
  rows: MonthlyPaymentTableRow[],
): Partial<Record<keyof MonthlyPaymentTableRow, unknown>> => {
  const sum = (key: keyof MonthlyPaymentTableRow): number =>
    rows.reduce((total, row) => total + Number(row[key] ?? 0), 0)

  return {
    employeeCode: '合計',
    employeeName: `${rows.length}人`,
    workDayCount: sum('workDayCount'),
    workHours: sum('workHours'),
    overtimeHours: sum('overtimeHours'),
    nightWorkHours: sum('nightWorkHours'),
    basicSalary: sum('basicSalary'),
    allowanceTotal: sum('allowanceTotal'),
    grossAmount: sum('grossAmount'),
    healthInsurance: sum('healthInsurance'),
    childCareContribution: sum('childCareContribution'),
    pensionInsurance: sum('pensionInsurance'),
    employmentInsurance: sum('employmentInsurance'),
    socialInsuranceTotal: sum('socialInsuranceTotal'),
    incomeTax: sum('incomeTax'),
    residentTax: sum('residentTax'),
    taxableAmount: sum('taxableAmount'),
    legalDeductionTotal: sum('legalDeductionTotal'),
    otherDeductionTotal: sum('otherDeductionTotal'),
    deductionTotal: sum('deductionTotal'),
    advancePaymentAmount: sum('advancePaymentAmount'),
    legalDepositRefundAmount: sum('legalDepositRefundAmount'),
    netPaymentAmount: sum('netPaymentAmount'),
  }
}

export const useMonthlyPaymentTableConfig = (
  rows: Ref<MonthlyPaymentTableRow[]>,
) => {
  const columns = computed<SimpleTableColumnDef<MonthlyPaymentTableRow>[]>(() => [
    { title: '社員コード', key: 'employeeCode', width: '130px', filter: { type: 'text' } },
    { title: '氏名', key: 'employeeName', width: '160px', filter: { type: 'text' } },
    { title: '支払日', key: 'paymentDate', width: '140px', filter: { type: 'date' }, formatter: value => value ? formatYearMonthDay(String(value)) : '' },
    { title: '出勤日数', key: 'workDayCount', width: '110px', filter: { type: 'number' }, formatter: value => `${Number(value ?? 0).toLocaleString()}日` },
    { title: '実働時間', key: 'workHours', width: '110px', filter: { type: 'number' }, formatter: duration },
    { title: '早出・残業', key: 'overtimeHours', width: '110px', filter: { type: 'number' }, formatter: duration },
    { title: '深夜', key: 'nightWorkHours', width: '90px', filter: { type: 'number' }, formatter: duration },
    { title: '基本給', key: 'basicSalary', width: '120px', filter: { type: 'number' }, formatter: money },
    { title: '手当合計', key: 'allowanceTotal', width: '120px', filter: { type: 'number' }, formatter: money },
    { title: '総支給額', key: 'grossAmount', width: '130px', filter: { type: 'number' }, formatter: money },
    { title: '健康・介護保険', key: 'healthInsurance', width: '140px', filter: { type: 'number' }, formatter: money },
    { title: '子ども・子育て支援金', key: 'childCareContribution', width: '180px', filter: { type: 'number' }, formatter: money },
    { title: '厚生年金', key: 'pensionInsurance', width: '120px', filter: { type: 'number' }, formatter: money },
    { title: '雇用保険', key: 'employmentInsurance', width: '120px', filter: { type: 'number' }, formatter: money },
    { title: '社会保険計', key: 'socialInsuranceTotal', width: '130px', filter: { type: 'number' }, formatter: money },
    { title: '所得税', key: 'incomeTax', width: '110px', filter: { type: 'number' }, formatter: money },
    { title: '住民税', key: 'residentTax', width: '110px', filter: { type: 'number' }, formatter: money },
    { title: '課税対象額', key: 'taxableAmount', width: '130px', filter: { type: 'number' }, formatter: money },
    { title: '法定控除合計', key: 'legalDeductionTotal', width: '140px', filter: { type: 'number' }, formatter: money },
    { title: 'その他控除合計', key: 'otherDeductionTotal', width: '150px', filter: { type: 'number' }, formatter: money },
    { title: '控除合計', key: 'deductionTotal', width: '130px', filter: { type: 'number' }, formatter: money },
    { title: '前払い額', key: 'advancePaymentAmount', width: '130px', filter: { type: 'number' }, formatter: money },
    { title: '法定準備金返済額', key: 'legalDepositRefundAmount', width: '170px', filter: { type: 'number' }, formatter: money },
    { title: '差引支給額', key: 'netPaymentAmount', width: '140px', filter: { type: 'number' }, formatter: money },
    {
      title: '計算状態',
      key: 'calculationStatus',
      width: '130px',
      filter: { type: 'select' },
      enumOptions: calculationStatusOptions,
    },
    { title: '計算エラー', key: 'calculationErrorCode', width: '220px', overflow: 'wrap', filter: { type: 'text' } },
  ])

  const filterRules = computed(() =>
    createSimpleTableFilterRules<MonthlyPaymentTableRow>(columns.value),
  )

  return {
    rows,
    columns,
    filterRules,
  }
}
