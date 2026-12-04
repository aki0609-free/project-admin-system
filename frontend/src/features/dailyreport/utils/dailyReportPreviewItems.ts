import type {
  DailyReportAmountItemForm,
  DailyReportInputItemResponse,
} from '@/features/dailyreport/types/dailyReportInputItemTypes'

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

    return {
      ...normalized,
      amount: savedAmount,
      manualOverride:
        Boolean(saved.manualOverride)
        || savedAmount !== calculatedAmount,
      overrideReason: saved.overrideReason ?? '',
    }
  })
}
