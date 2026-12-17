import { computed, ref, watch } from 'vue'

import type { ToolbarItem } from '@/shared/components/toolbar/types/types'
import {
  businessMonthWithOffset,
  formatYearMonth,
} from '@/shared/utils/DateUtils'

import { useClosingSummaryQuery } from '../api/useClosingSummaryQuery'
import { useMonthlyPaymentDetailsQuery } from '../api/useMonthlyPaymentDetailsQuery'
import { useCloseClosingMutation } from '../api/useCloseClosingMutation'
import { useRecloseClosingMutation } from '../api/useRecloseClosingMutation'
import {
  createMonthlyPaymentRows,
  createMonthlyPaymentSummaryRow,
  type MonthlyPaymentTableRow,
} from './useMonthlyPaymentTableConfig'

export const useMonthlyOperationPage = () => {
  const targetMonth = ref(businessMonthWithOffset(-1))

  const activeTab = ref<'summary' | 'details' | 'reports'>('summary')
  const errorMessage = ref('')
  const detailRows = ref<MonthlyPaymentTableRow[]>([])

  const summaryQuery = useClosingSummaryQuery(targetMonth)
  const detailsQuery = useMonthlyPaymentDetailsQuery(targetMonth)

  const closeMutation = useCloseClosingMutation()
  const recloseMutation = useRecloseClosingMutation()

  const summary = computed(() => summaryQuery.summary.value)

  watch(
    () => detailsQuery.details.value,
    details => {
      detailRows.value = createMonthlyPaymentRows(details)
    },
    { immediate: true },
  )

  const detailSummaryRow = computed(() =>
    createMonthlyPaymentSummaryRow(detailRows.value),
  )

  const unreadyCalculationCount = computed(() =>
    detailRows.value.filter(row => row.calculationStatus === '計算未準備').length,
  )

  const isClosed = computed(
    () => summary.value?.closing?.status === 'CLOSED',
  )
  const isProcessing = computed(
    () => summary.value?.closing?.status === 'PROCESSING',
  )
  const isFailed = computed(
    () => summary.value?.closing?.status === 'FAILED',
  )
  const hasCompletedVersion = computed(
    () => (summary.value?.closing?.closingVersion ?? 0) > 0,
  )
  const shouldReclose = computed(
    () => isClosed.value || (isFailed.value && hasCompletedVersion.value),
  )
  const busy = computed(
    () => closeMutation.isPending.value
      || recloseMutation.isPending.value
      || isProcessing.value,
  )

  const tabs = [
    { label: '概要', value: 'summary' },
    { label: '明細', value: 'details' },
    { label: '帳票', value: 'reports' },
  ]

  const closeClosing = async () => {
    if (!confirm(`${formatYearMonth(targetMonth.value)}を締め処理しますか？`)) {
      return
    }

    errorMessage.value = ''
    try {
      await closeMutation.mutateAsync(targetMonth.value)
      await summaryQuery.refetch()
    } catch (error) {
      const refreshed = await summaryQuery.refetch()
      errorMessage.value = refreshed.data?.closing?.note
        || resolveErrorMessage(error, '月次締め処理に失敗しました。')
    }
  }

  const recloseClosing = async () => {
    if (
      !confirm(
        `${formatYearMonth(targetMonth.value)}を再締めしますか？\nVersionが1つ増えます。`,
      )
    ) {
      return
    }

    errorMessage.value = ''
    try {
      await recloseMutation.mutateAsync(targetMonth.value)
      await summaryQuery.refetch()
    } catch (error) {
      const refreshed = await summaryQuery.refetch()
      errorMessage.value = refreshed.data?.closing?.note
        || resolveErrorMessage(error, '月次再締め処理に失敗しました。')
    }
  }

  watch(targetMonth, () => {
    errorMessage.value = ''
  })

  const leftToolbarItems = computed<ToolbarItem[]>(() => [
    {
      type: 'button',
      label: shouldReclose.value ? '再締め' : '締め処理',
      color: 'primary',
      disabled: busy.value,
      loading: busy.value,
      onClick: shouldReclose.value
        ? recloseClosing
        : closeClosing,
    },
  ])

  const rightToolbarItems = computed<ToolbarItem[]>(() => [
    {
      type: 'button',
      label: '再読込',
      color: 'secondary',
      disabled: busy.value,
      onClick: async () => {
        await Promise.all([
          summaryQuery.refetch(),
          detailsQuery.refetch(),
        ])
      },
    },
  ])

  return {
    targetMonth,

    activeTab,
    tabs,

    summary,
    detailRows,
    detailSummaryRow,
    unreadyCalculationCount,
    errorMessage,

    leftToolbarItems,
    rightToolbarItems,
  }
}

const resolveErrorMessage = (error: unknown, fallback: string) => {
  if (error instanceof Error && error.message) return error.message
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = (error as { message?: unknown }).message
    if (typeof message === 'string' && message) return message
  }
  return fallback
}
