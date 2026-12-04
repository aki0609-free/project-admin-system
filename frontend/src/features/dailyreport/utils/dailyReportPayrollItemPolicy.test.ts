import { describe, expect, it } from 'vitest'

import {
  EXISTING_REPORT_VALUE_PRESERVED_REASON,
  LEGAL_DEPOSIT_SYSTEM_OVERRIDE_REASON,
  isExistingReportValuePreserved,
  requiresManualOverrideReason,
  resolveManualOverrideReason,
} from './dailyReportPayrollItemPolicy'

describe('dailyReportPayrollItemPolicy', () => {
  it('法定準備金は理由欄を表示せずシステム理由を保存する', () => {
    expect(
      requiresManualOverrideReason('LEGAL_DEPOSIT', true),
    ).toBe(false)
    expect(
      resolveManualOverrideReason('LEGAL_DEPOSIT', true, ''),
    ).toBe(LEGAL_DEPOSIT_SYSTEM_OVERRIDE_REASON)
  })

  it('その他の手動変更は入力理由を維持する', () => {
    expect(
      requiresManualOverrideReason('OTHER_DEDUCTION', true),
    ).toBe(true)
    expect(
      resolveManualOverrideReason(
        'OTHER_DEDUCTION',
        true,
        ' 金額調整 ',
      ),
    ).toBe('金額調整')
  })

  it('既存日報の保存値保護は利用者向けの理由入力を求めない', () => {
    expect(
      isExistingReportValuePreserved(
        EXISTING_REPORT_VALUE_PRESERVED_REASON,
      ),
    ).toBe(true)
    expect(
      requiresManualOverrideReason(
        'DORMITORY_FEE',
        true,
        EXISTING_REPORT_VALUE_PRESERVED_REASON,
      ),
    ).toBe(false)
  })
})
