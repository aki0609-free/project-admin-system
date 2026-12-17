export type MonthlyPaymentDetailResponse = {
  employeeId: number
  employeeCode: string
  employeeName: string
  paymentDate: string | null
  workDayCount: number
  workHours: number
  overtimeHours: number
  nightWorkHours: number
  basicSalary: number
  allowanceTotal: number
  grossAmount: number
  healthInsurance: number
  childCareContribution: number
  pensionInsurance: number
  employmentInsurance: number
  socialInsuranceTotal: number
  incomeTax: number
  residentTax: number
  taxableAmount: number
  legalDeductionTotal: number
  otherDeductionTotal: number
  deductionTotal: number
  advancePaymentAmount: number
  legalDepositRefundAmount: number
  netPaymentAmount: number
  calculationReady: boolean
  calculationErrorCode: string | null
}
