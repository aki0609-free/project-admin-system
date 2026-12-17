import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import {
  createDailyPaymentRows,
  createDailyPaymentSummaryRow,
  useDailyPaymentTableConfig,
} from './useDailyPaymentTableConfig'
import type { DailyPaymentReportDetailResponse } from '../types/dailyPaymentApiTypes'

const detail = (
  reportId: number,
  overrides: Partial<DailyPaymentReportDetailResponse> = {},
): DailyPaymentReportDetailResponse => ({
  reportId,
  workDate: '2026-11-01',
  paymentDate: '2026-11-02',
  employeeId: reportId,
  employeeCode: `E${reportId}`,
  employeeName: `従業員${reportId}`,
  customerName: '株式会社富陽',
  siteName: '第一現場',
  jobName: '普通作業員',
  workDescription: '',
  startTime: '08:00:00',
  endTime: '17:00:00',
  breakMinutes: 60,
  workHours: 8,
  overtimeHours: 0,
  nightWorkHours: 0,
  holidayWorkHours: 0,
  normalPayAmount: 10_000,
  overtimePayAmount: 0,
  nightPayAmount: 0,
  holidayPayAmount: 0,
  allowanceAmount: 500,
  deductionAmount: 1_000,
  loanRepaymentAmount: 0,
  savingAmount: 0,
  savingWithdrawalAmount: 0,
  estimatedGrossPayAmount: 10_500,
  estimatedNetPayAmount: 9_500,
  vehicleArrangementType: 'NONE',
  mileage: 0,
  passengerCount: 0,
  paidLeaveDays: 0,
  ...overrides,
})

describe('日次管理明細テーブル', () => {
  it('日報1件を1行へ変換する', () => {
    const rows = createDailyPaymentRows([detail(1), detail(2)])

    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({
      id: 1,
      customerName: '株式会社富陽',
      siteName: '第一現場',
    })
  })

  it('選択した支払日の全明細を合計する', () => {
    const rows = createDailyPaymentRows([
      detail(1),
      detail(2, {
        workHours: 4,
        normalPayAmount: 6_000,
        allowanceAmount: 200,
        deductionAmount: 300,
        estimatedGrossPayAmount: 6_200,
        estimatedNetPayAmount: 5_900,
      }),
    ])

    const summary = createDailyPaymentSummaryRow(rows, '2026-11-02')

    expect(summary).toMatchObject({
      workDate: '合計',
      paymentDate: '2026-11-02',
      workHours: 12,
      normalPayAmount: 16_000,
      allowanceAmount: 700,
      deductionAmount: 1_300,
      estimatedGrossPayAmount: 16_700,
      estimatedNetPayAmount: 15_400,
    })
    expect(summary).not.toHaveProperty('mileage')
    expect(summary).not.toHaveProperty('passengerCount')
  })

  it('表示する全カラムにフィルターを設定し、有給取得は表示しない', () => {
    const { columns } = useDailyPaymentTableConfig(ref([]))

    expect(columns.value.every(column => column.filter != null)).toBe(true)
    expect(columns.value.map(column => String(column.key))).not.toContain('paidLeaveDays')
  })
})
