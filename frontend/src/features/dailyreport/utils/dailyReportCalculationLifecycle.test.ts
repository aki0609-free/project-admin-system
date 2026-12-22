import { describe, expect, it } from 'vitest'

import { shouldPreserveSavedDailyReportCalculation } from './dailyReportCalculationLifecycle'

describe('dailyReportCalculationLifecycle', () => {
  it('既存日報を開いただけの状態では保存済み計算値を維持する', () => {
    expect(shouldPreserveSavedDailyReportCalculation(268, true)).toBe(true)
  })

  it('既存日報でも計算入力の編集後は再計算を許可する', () => {
    expect(shouldPreserveSavedDailyReportCalculation(268, false)).toBe(false)
  })

  it('新規日報ではリアルタイム再計算を妨げない', () => {
    expect(shouldPreserveSavedDailyReportCalculation(0, true)).toBe(false)
  })
})
