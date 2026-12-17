import { computed, ref, watch } from 'vue'
import type { ToolbarItem } from '@/shared/components/toolbar/types/types'
import { useDailyPaymentsQuery } from '../api/useDailyPaymentsQuery'
import { useDailyPaymentDetailsQuery } from '../api/useDailyPaymentDetailsQuery'
import {
  createDailyPaymentRows,
  createDailyPaymentSummaryRow,
  type DailyPaymentTableRow,
} from './useDailyPaymentTableConfig'
import { businessDateWithOffset } from '@/shared/utils/DateUtils'

export const useDailyOperationPage = () => {
  const paymentDate = ref(businessDateWithOffset(-1))
  const activeTab = ref<'summary' | 'details' | 'reports'>('summary')
  const detailRows = ref<DailyPaymentTableRow[]>([])

  const paymentsQuery = useDailyPaymentsQuery(paymentDate)
  const detailsQuery = useDailyPaymentDetailsQuery(paymentDate)

  watch(
    () => detailsQuery.details.value,
    (details) => {
      detailRows.value = createDailyPaymentRows(details)
    },
    { immediate: true },
  )

  const employeeCount = computed(() => paymentsQuery.payments.value.length)

  const totalPaymentAmount = computed(() =>
    paymentsQuery.payments.value.reduce(
      (sum, payment) => sum + Number(payment.plannedAmount ?? 0),
      0,
    ),
  )

  const detailSummaryRow = computed(() =>
    createDailyPaymentSummaryRow(detailRows.value, paymentDate.value),
  )

  const tabs = [
    { label: '概要', value: 'summary' },
    { label: '明細', value: 'details' },
    { label: '帳票', value: 'reports' },
  ]

  const leftToolbarItems = computed<ToolbarItem[]>(() => [])

  const rightToolbarItems = computed<ToolbarItem[]>(() => [
    {
      type: 'button',
      label: '再読込',
      color: 'secondary',
      onClick: async () => {
        await Promise.all([
          paymentsQuery.refetch(),
          detailsQuery.refetch(),
        ])
      },
    },
  ])

  const countText = computed(() =>
    activeTab.value === 'details'
      ? `対象者：${employeeCount.value} 人／日報：${detailRows.value.length} 件`
      : `対象者：${employeeCount.value} 人`,
  )

  return {
    paymentDate,
    activeTab,
    tabs,

    detailRows,
    detailSummaryRow,
    countText,

    employeeCount,
    totalPaymentAmount,

    paymentsQuery,
    detailsQuery,

    leftToolbarItems,
    rightToolbarItems,

  }
}
