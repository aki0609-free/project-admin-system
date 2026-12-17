import { computed, type Ref } from 'vue'
import { get } from '@/shared/api/http'
import { useAppQuery } from '@/shared/api/useAppQuery'
import type { DailyPaymentReportDetailResponse } from '../types/dailyPaymentApiTypes'
import { dailyPaymentQueryKeys } from './queryKeys'

export const useDailyPaymentDetailsQuery = (
  paymentDate: Ref<string>,
) => {
  const query = useAppQuery({
    queryKey: computed(() => dailyPaymentQueryKeys.reportDetails(paymentDate.value)),
    enabled: computed(() => !!paymentDate.value),
    queryFn: async () =>
      await get<DailyPaymentReportDetailResponse[]>(
        '/api/operation/daily-payments/details',
        {
          params: {
            query: {
              paymentDate: paymentDate.value,
            },
          },
        },
      ),
  })

  return {
    ...query,
    details: computed(() => query.data.value ?? []),
  }
}
