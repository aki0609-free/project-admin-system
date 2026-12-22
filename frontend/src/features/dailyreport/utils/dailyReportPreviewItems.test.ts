import { describe, expect, it } from 'vitest'

import type { DailyReportAmountItemForm } from '@/features/dailyreport/types/dailyReportInputItemTypes'
import { EXISTING_REPORT_VALUE_PRESERVED_REASON } from './dailyReportPayrollItemPolicy'
import { mergeDailyReportPreviewItems } from './dailyReportPreviewItems'

const item = (
  overrides: Partial<DailyReportAmountItemForm> = {},
): DailyReportAmountItemForm => ({
  masterId: 1,
  code: 'DORMITORY_FEE',
  name: '寮費',
  itemType: 'DEDUCTION',
  inputMode: 'AUTO_WITH_OVERRIDE',
  calculatedAmount: 1700,
  amount: 1700,
  manualOverride: false,
  overrideReason: '',
  editable: true,
  displayOrder: 1,
  balanceTracked: true,
  balanceUnit: 'AMOUNT',
  advanceConsumptionAllowed: false,
  openingQuantity: 0,
  accruedQuantity: 1700,
  consumedQuantity: 0,
  remainingQuantity: 1700,
  quantity: 0,
  remainingAfterQuantity: 1700,
  ...overrides,
})

describe('mergeDailyReportPreviewItems', () => {
  it('既存日報の初回プレビューでは保存済み金額を維持する', () => {
    const result = mergeDailyReportPreviewItems(
      [item({ amount: 0, calculatedAmount: 0 })],
      [item()],
      true,
    )

    expect(result[0]?.amount).toBe(0)
    expect(result[0]?.calculatedAmount).toBe(1700)
    expect(result[0]?.manualOverride).toBe(true)
    expect(result[0]?.overrideReason).toBe(
      EXISTING_REPORT_VALUE_PRESERVED_REASON,
    )
  })

  it('新規日報では最新の計算初期値を使用する', () => {
    const result = mergeDailyReportPreviewItems(
      [item({ amount: 0 })],
      [item()],
      false,
    )

    expect(result[0]?.amount).toBe(1700)
    expect(result[0]?.manualOverride).toBe(false)
  })

  it('既存の手入力状態と理由を維持する', () => {
    const result = mergeDailyReportPreviewItems(
      [item({ amount: 1200, manualOverride: true, overrideReason: '実徴収額' })],
      [item()],
      true,
    )

    expect(result[0]?.amount).toBe(1200)
    expect(result[0]?.manualOverride).toBe(true)
    expect(result[0]?.overrideReason).toBe('実徴収額')
  })

  it('既存日報の金額を維持しつつ通常項目の残高管理表示を解除する', () => {
    const result = mergeDailyReportPreviewItems(
      [item({
        amount: 1200,
        balanceTracked: true,
        balanceUnit: 'COUNT',
        remainingQuantity: 0,
      })],
      [item({
        amount: 1700,
        balanceTracked: false,
        balanceUnit: null,
        remainingQuantity: 0,
        quantity: 0,
      })],
      true,
    )

    expect(result[0]?.amount).toBe(1200)
    expect(result[0]?.balanceTracked).toBe(false)
    expect(result[0]?.balanceUnit).toBeNull()
  })
})
