<script setup lang="ts">
import type { ContributionKind } from '#shared/types/contributors'
import { mergeActivity } from '#shared/utils/contributor-chart'
import { CONTRIBUTION_KINDS, getWeekCount, hasJoined } from '#shared/utils/contributor-stats'
import { normalizeSearchParam } from '#shared/utils/url'

definePageMeta({
  preserveScrollOnQuery: true,
})

useSeoMeta({
  title: () => `${$t('contributors.title')} - npmx`,
  ogTitle: () => `${$t('contributors.title')} - npmx`,
  description: () => $t('contributors.meta_description'),
  ogDescription: () => $t('contributors.meta_description'),
})

defineOgImage(
  'Contributors.takumi',
  { title: () => $t('contributors.heading') },
  { alt: () => `${$t('contributors.title')} — npmx` },
)

const route = useRoute()
const router = useRouter()

const statsRequest = useContributorsOverview()
const { data: overview, refresh, status } = statsRequest
const hasTriedInBrowser = shallowRef(false)
const isLoading = computed(
  () => !overview.value && (!hasTriedInBrowser.value || status.value === 'pending'),
)

const query = shallowRef('')
const kind = shallowRef<ContributionKind | null>(null)
const contributors = computed(() => overview.value?.contributors ?? [])
const dayCount = computed(() => overview.value?.totals.length ?? 0)
const lastDay = computed(() => Math.max(dayCount.value - 1, 0))

const scrubbedDay = shallowRef<number | null>(null)
const day = computed({
  get: () => scrubbedDay.value ?? lastDay.value,
  set: value => {
    scrubbedDay.value = value >= lastDay.value ? null : value
  },
})

const mergedDays = computed(() =>
  mergeActivity(
    contributors.value.flatMap(({ days }) => days),
    dayCount.value,
  ),
)

const ranking = computed(() => rankContributors(contributors.value, kind.value))
const maxPoints = computed(() => ranking.value[0]?.points ?? 1)
const visibleRanking = computed(() =>
  query.value.trim()
    ? ranking.value.filter(({ contributor }) => matchesLogin(contributor.login, query.value))
    : ranking.value,
)
const matches = computed(() =>
  query.value.trim()
    ? new Set(visibleRanking.value.map(({ contributor }) => contributor.login))
    : null,
)
const newcomers = computed(() => getNewcomers(contributors.value, dayCount.value))

const peopleCount = computed(
  () => contributors.value.filter(contributor => hasJoined(contributor, day.value)).length,
)

// The page is cached without its query, so the filter is only applied in the browser.
onMounted(applyQuery)
watch(() => route.query.kind, applyQuery)

onMounted(async () => {
  await statsRequest
  if (!overview.value) await refresh()
  hasTriedInBrowser.value = true
})

watch(kind, value => {
  router.replace({ query: { ...route.query, kind: value ?? undefined } })
})

function applyQuery() {
  kind.value = getQueryKind()
}

function getQueryKind(): ContributionKind | null {
  const queryKind = normalizeSearchParam(route.query.kind)
  return CONTRIBUTION_KINDS.find(value => value === queryKind) ?? null
}

if (import.meta.server) {
  const event = useRequestEvent()
  await statsRequest
  // Keeps the CDN from caching a page without stats.
  if (event && !overview.value) setResponseStatus(event, 503)
}
</script>

<template>
  <main class="container w-full flex-1 overflow-x-hidden py-12 sm:py-16">
    <header class="mb-10">
      <div class="flex items-baseline justify-between gap-4">
        <h1 class="font-mono text-3xl font-medium sm:text-4xl">
          {{ $t('contributors.heading') }}
        </h1>
        <BackButton />
      </div>
    </header>

    <ContributorPageSkeleton v-if="isLoading" />

    <section
      v-else-if="!overview || contributors.length === 0"
      class="rounded-lg border border-border bg-bg-subtle p-6"
      role="alert"
    >
      <h2 class="mb-2 font-mono text-lg">{{ $t('contributors.unavailable.title') }}</h2>
      <p class="mb-4 text-fg-muted">{{ $t('contributors.unavailable.description') }}</p>
      <ButtonBase classicon="i-lucide:refresh-cw" @click="refresh()">
        {{ $t('common.try_again') }}
      </ButtonBase>
    </section>

    <template v-else>
      <ContributorSampleNotice v-if="contributors.some(isSampleContributor)" class="mb-8" />

      <section aria-labelledby="bloom-heading" class="mb-16">
        <h2 id="bloom-heading" class="sr-only">{{ $t('contributors.bloom.title') }}</h2>

        <ContributorTotals :day :overview :people-count class="mb-8" />

        <div class="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <ContributorKindFilter v-model="kind" />

          <search class="block md:w-72">
            <label for="contributor-search" class="sr-only">
              {{ $t('contributors.search.label') }}
            </label>
            <InputBase
              id="contributor-search"
              v-model="query"
              type="search"
              class="w-full"
              :placeholder="$t('contributors.search.placeholder')"
            />
          </search>
        </div>

        <ContributorStage
          v-model:day="day"
          :days="mergedDays"
          :kind
          :matches
          :overview
          :people-count
        />
      </section>

      <div class="grid gap-x-16 gap-y-16 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <section aria-labelledby="leaderboard-heading">
          <h2 id="leaderboard-heading" class="mb-4 text-lg uppercase tracking-wider text-fg">
            {{ $t('contributors.leaderboard.title') }}
          </h2>
          <p class="sr-only" role="status">
            {{
              query.trim()
                ? $t(
                    'contributors.search.results',
                    { count: $n(visibleRanking.length) },
                    visibleRanking.length,
                  )
                : ''
            }}
          </p>
          <ContributorLeaderboard
            v-if="visibleRanking.length > 0"
            :entries="visibleRanking"
            :kind
            :max-points
            :week-count="getWeekCount(dayCount)"
          />
          <div v-else class="border-y border-border py-8">
            <p class="mb-2 font-mono text-fg">
              {{ $t('contributors.search.empty_title', { query: query.trim() }) }}
            </p>
            <p class="text-fg-muted">
              <i18n-t keypath="contributors.search.empty_description" tag="span" scope="global">
                <template #link>
                  <LinkBase to="https://github.com/npmx-dev/npmx.dev/contribute">
                    {{ $t('contributors.search.empty_link') }}
                  </LinkBase>
                </template>
              </i18n-t>
            </p>
          </div>
        </section>

        <aside class="space-y-12">
          <section v-if="newcomers.length > 0" aria-labelledby="newcomers-heading">
            <h2 id="newcomers-heading" class="mb-4 text-lg uppercase tracking-wider text-fg">
              {{ $t('contributors.newcomers.title') }}
            </h2>
            <ContributorNewcomers :newcomers />
          </section>
          <section aria-labelledby="records-heading">
            <h2 id="records-heading" class="mb-4 text-lg uppercase tracking-wider text-fg">
              {{ $t('contributors.records.title') }}
            </h2>
            <ContributorRecords :contributors />
          </section>
          <section aria-labelledby="score-heading">
            <h2 id="score-heading" class="mb-4 text-lg uppercase tracking-wider text-fg">
              {{ $t('contributors.score.title') }}
            </h2>
            <ContributorScoreGuide />
          </section>
        </aside>
      </div>
    </template>

    <CallToAction class="mt-16" />
  </main>
</template>
