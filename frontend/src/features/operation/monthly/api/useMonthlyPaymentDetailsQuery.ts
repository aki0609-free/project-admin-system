import { computed, unref, type MaybeRef } from 'vue'
import { get } from '@/shared/api/http'
import { useAppQuery } from '@/shared/api/useAppQuery'
import type { MonthlyPaymentDetailResponse } from '../types/monthlyPaymentDetailTypes'
import { queryKeys } from './closingQueryKeys'

export const useMonthlyPaymentDetailsQuery = (
  targetMonth: MaybeRef<string>,
) => {
  const query = useAppQuery<MonthlyPaymentDetailResponse[]>({
    queryKey: computed(() =>
      queryKeys.closings.details(unref(targetMonth)),
    ),
    enabled: computed(() => !!unref(targetMonth)),
    queryFn: () =>
      get<MonthlyPaymentDetailResponse[]>(
        '/api/operation/monthly/details',
        {
          params: {
            query: {
              targetMonth: unref(targetMonth),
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
