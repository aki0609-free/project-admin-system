export type DailyPaymentStatus = 'PENDING' | 'PAID' | 'CANCELLED'

export type DailyPaymentReportDetailResponse = {
  reportId: number
  workDate: string
  paymentDate: string

  employeeId: number
  employeeCode: string
  employeeName: string

  customerName: string | null
  siteName: string | null
  jobName: string | null
  workDescription: string | null

  startTime: string | null
  endTime: string | null
  breakMinutes: number
  workHours: number
  overtimeHours: number
  nightWorkHours: number
  holidayWorkHours: number

  normalPayAmount: number
  overtimePayAmount: number
  nightPayAmount: number
  holidayPayAmount: number
  allowanceAmount: number
  deductionAmount: number
  loanRepaymentAmount: number
  savingAmount: number
  savingWithdrawalAmount: number
  estimatedGrossPayAmount: number
  estimatedNetPayAmount: number

  vehicleArrangementType: 'NONE' | 'COMPANY' | 'EMPLOYEE' | 'PASSENGER'
  mileage: number
  passengerCount: number
  paidLeaveDays: number
}

export type DailyPaymentResponse = {
  id: number | null
  paymentDate: string

  employeeId: number
  employeeCode: string
  employeeName: string

  plannedAmount: number
  actualAmount: number

  status: DailyPaymentStatus
  paidAt: string | null
  note: string | null
}

export type DailyPaymentDenominationResponse = {
  yen10000: number
  yen5000: number
  yen1000: number
  yen500: number
  yen100: number
  yen50: number
  yen10: number
  yen5: number
  yen1: number
}

export type DailyPaymentPrintDetailResponse = {
  employeeId: number
  employeeCode: string
  employeeName: string
  plannedAmount: number
  actualAmount: number
  note: string | null
  denomination: DailyPaymentDenominationResponse
}

export type DailyPaymentPrintSummaryResponse = {
  paymentDate: string
  employeeCount: number
  totalPlannedAmount: number
  totalActualAmount: number
  totalDenomination: DailyPaymentDenominationResponse
  details: DailyPaymentPrintDetailResponse[]
}
