import type {
  DailyReportAmountItemForm,
  DailyReportInputItemResponse,
} from '@/features/dailyreport/types/dailyReportInputItemTypes'
import { EXISTING_REPORT_VALUE_PRESERVED_REASON } from './dailyReportPayrollItemPolicy'

export const mergeDailyReportPreviewItems = (
  currentItems: DailyReportAmountItemForm[],
  previewItems: DailyReportInputItemResponse[],
  preserveSavedAmounts: boolean,
): DailyReportAmountItemForm[] => {
  const currentByMasterId = new Map(
    currentItems.map(item => [item.masterId, item]),
  )

  return previewItems.map(item => {
    const normalized = {
      ...item,
      amount: item.amount ?? 0,
      overrideReason: item.overrideReason ?? '',
    }

    if (!preserveSavedAmounts) {
      return normalized
    }

    const saved = currentByMasterId.get(item.masterId)
    if (!saved) {
      return normalized
    }

    const savedAmount = saved.amount ?? 0
    const calculatedAmount = item.calculatedAmount ?? item.amount ?? 0
    const preservesDifferentSavedAmount =
      !saved.manualOverride
      && savedAmount !== calculatedAmount

    return {
      ...normalized,
      amount: savedAmount,
      manualOverride:
        Boolean(saved.manualOverride)
        || preservesDifferentSavedAmount,
      overrideReason:
        saved.overrideReason
        || (preservesDifferentSavedAmount
          ? EXISTING_REPORT_VALUE_PRESERVED_REASON
          : ''),
    }
  })
}
