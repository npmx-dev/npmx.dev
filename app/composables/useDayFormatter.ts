import { getDayDate } from '#shared/utils/contributor-stats'

/** Formats a day of the contributor stats. Days are counted in UTC, so they are shown in UTC too. */
export function useDayFormatter(startDate: MaybeRefOrGetter<string>) {
  const { locale } = useI18n()
  const formatter = computed(
    () => new Intl.DateTimeFormat(locale.value, { dateStyle: 'long', timeZone: 'UTC' }),
  )

  return (day: number) => formatter.value.format(getDayDate(toValue(startDate), day))
}
