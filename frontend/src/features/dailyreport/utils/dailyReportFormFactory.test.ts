import { describe, expect, it } from 'vitest'

import { createEmptyDailyReportForm } from './dailyReportFormFactory'

describe('dailyReportFormFactory', () => {
  it('新規日報へ標準時刻と休憩1時間・残業0時間を設定する', () => {
    const form = createEmptyDailyReportForm()

    expect(form.startTime).toBe('08:00')
    expect(form.endTime).toBe('17:00')
    expect(form.breakMinutes).toBe(60)
    expect(form.overtimeHours).toBe(0)
    expect(form.savingWithdrawalAmount).toBe(0)
  })
})
