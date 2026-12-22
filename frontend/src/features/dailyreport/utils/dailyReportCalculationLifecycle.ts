export const shouldPreserveSavedDailyReportCalculation = (
  reportId: number,
  existingReportCalculationPristine: boolean,
) => reportId > 0 && existingReportCalculationPristine
