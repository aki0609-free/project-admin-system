export const queryKeys = {
  closings: {
    all: ['closings'] as const,

    summary: (targetMonth: string) =>
      [...queryKeys.closings.all, 'summary', targetMonth] as const,

    details: (targetMonth: string) =>
      [...queryKeys.closings.all, 'details', targetMonth] as const,
  },
}
