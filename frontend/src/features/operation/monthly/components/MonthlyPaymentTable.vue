<script setup lang="ts">
import { toRef } from 'vue'
import SimpleTable from '@/shared/components/table/simple_table/SimpleTable.vue'
import {
  useMonthlyPaymentTableConfig,
  type MonthlyPaymentTableRow,
} from '../composables/useMonthlyPaymentTableConfig'

const props = defineProps<{
  items: MonthlyPaymentTableRow[]
  summaryRow: Partial<Record<keyof MonthlyPaymentTableRow, unknown>>
}>()

const {
  rows,
  columns,
  filterRules,
} = useMonthlyPaymentTableConfig(
  toRef(props, 'items'),
)
</script>

<template>
  <SimpleTable
    table-key="monthly-payment-table"
    item-key="id"
    :items="rows"
    :columns="columns"
    :filter-rules="filterRules"
    :summary-row="summaryRow"
  />
</template>
