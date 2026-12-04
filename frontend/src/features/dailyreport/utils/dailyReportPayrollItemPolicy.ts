export const LEGAL_DEPOSIT_CODE = 'LEGAL_DEPOSIT'

export const LEGAL_DEPOSIT_SYSTEM_OVERRIDE_REASON =
  '日報入力による法定準備金手動調整'

export const EXISTING_REPORT_VALUE_PRESERVED_REASON =
  '既存日報の保存済み金額を維持'

export const isExistingReportValuePreserved = (
  reason: string | null | undefined,
): boolean =>
  reason?.trim() === EXISTING_REPORT_VALUE_PRESERVED_REASON

export const requiresManualOverrideReason = (
  code: string,
  manualOverride: boolean,
  reason?: string | null,
): boolean =>
  manualOverride
  && code !== LEGAL_DEPOSIT_CODE
  && !isExistingReportValuePreserved(reason)

export const resolveManualOverrideReason = (
  code: string,
  manualOverride: boolean,
  reason: string | null | undefined,
): string | null => {
  if (!manualOverride) return null

  const normalized = reason?.trim() ?? ''
  if (normalized) return normalized

  return code === LEGAL_DEPOSIT_CODE
    ? LEGAL_DEPOSIT_SYSTEM_OVERRIDE_REASON
    : null
}
