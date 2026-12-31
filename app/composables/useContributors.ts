import type { ContributorProfile, ContributorsOverview } from '#shared/types/contributors'
import { getContributorProfile } from '#shared/utils/contributor-stats'

// Collecting the stats for the first time takes a while, so the page shows that it is loading.
const SERVER_TIMEOUT_MS = 3000

/** The stats this visit started with. Reusing them keeps numbers from changing between pages. */
function useVisitOverview() {
  return useState('contributors-overview', () => shallowRef<ContributorsOverview | null>(null))
}

export function useContributorsOverview() {
  const visitOverview = useVisitOverview()
  const request = useFetch<ContributorsOverview>('/api/contributor-stats', {
    getCachedData: (key, nuxtApp) => nuxtApp.payload.data[key] ?? visitOverview.value ?? undefined,
    timeout: import.meta.server ? SERVER_TIMEOUT_MS : undefined,
  })

  if (import.meta.client) {
    watch(
      request.data,
      overview => {
        if (overview) visitOverview.value = overview
      },
      { immediate: true },
    )
  }

  return request
}

export function useContributorProfile(username: MaybeRefOrGetter<string>) {
  const visitOverview = useVisitOverview()
  const request = useFetch<ContributorProfile>(
    () => `/api/contributor-stats/${encodeURIComponent(toValue(username))}`,
  )

  /** Highlights are missing while only the overview is loaded. */
  const profile = computed(() => {
    const visitProfile =
      visitOverview.value && getContributorProfile(visitOverview.value, toValue(username))
    if (!visitProfile) return request.data.value ?? null

    return { ...visitProfile, highlights: request.data.value?.highlights ?? null }
  })

  return { profile, request }
}
