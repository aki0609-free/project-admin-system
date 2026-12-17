import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import {
  createMonthlyPaymentRows,
  createMonthlyPaymentSummaryRow,
  useMonthlyPaymentTableConfig,
} from './useMonthlyPaymentTableConfig'
import type { MonthlyPaymentDetailResponse } from '../types/monthlyPaymentDetailTypes'

const detail = (
  employeeId: number,
  overrides: Partial<MonthlyPaymentDetailResponse> = {},
): MonthlyPaymentDetailResponse => ({
  employeeId,
  employeeCode: `E${employeeId}`,
  employeeName: `従業員${employeeId}`,
  paymentDate: '2026-12-15',
  workDayCount: 20,
  workHours: 160,
  overtimeHours: 4,
  nightWorkHours: 1,
  basicSalary: 200_000,
  allowanceTotal: 20_000,
  grossAmount: 220_000,
  healthInsurance: 10_000,
  childCareContribution: 500,
  pensionInsurance: 20_000,
  employmentInsurance: 1_000,
  socialInsuranceTotal: 31_500,
  incomeTax: 5_000,
  residentTax: 6_000,
  taxableAmount: 188_500,
  legalDeductionTotal: 42_500,
  otherDeductionTotal: 7_500,
  deductionTotal: 50_000,
  advancePaymentAmount: 0,
  legalDepositRefundAmount: 1_000,
  netPaymentAmount: 170_000,
  calculationReady: true,
  calculationErrorCode: null,
  ...overrides,
})

describe('月次管理明細テーブル', () => {
  it('最新月次給与データを従業員1人1行へ変換する', () => {
    const rows = createMonthlyPaymentRows([
      detail(1),
      detail(2, {
        calculationReady: false,
        calculationErrorCode: 'STANDARD_REMUNERATION_NOT_READY',
      }),
    ])

    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({
      id: 1,
      grossAmount: 220_000,
      calculationStatus: '計算可能',
    })
    expect(rows[1]).toMatchObject({
      calculationStatus: '計算未準備',
      calculationErrorCode: 'STANDARD_REMUNERATION_NOT_READY',
    })
  })

  it('対象月の人数・時間・金額を合計する', () => {
    const rows = createMonthlyPaymentRows([
      detail(1),
      detail(2, {
        workDayCount: 10,
        workHours: 80,
        grossAmount: 120_000,
        deductionTotal: 30_000,
        netPaymentAmount: 90_000,
      }),
    ])

    const summary = createMonthlyPaymentSummaryRow(rows)

    expect(summary).toMatchObject({
      employeeCode: '合計',
      employeeName: '2人',
      workDayCount: 30,
      workHours: 240,
      grossAmount: 340_000,
      deductionTotal: 80_000,
      netPaymentAmount: 260_000,
    })
    expect(summary).not.toHaveProperty('paymentDate')
    expect(summary).not.toHaveProperty('calculationStatus')
  })

  it('表示する全カラムにフィルターを設定する', () => {
    const { columns } = useMonthlyPaymentTableConfig(ref([]))

    expect(columns.value.every(column => column.filter != null)).toBe(true)
  })
})
