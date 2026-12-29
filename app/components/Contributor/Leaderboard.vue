<script setup lang="ts">
import type { ContributionKind } from '#shared/types/contributors'
import type { RankedContributor } from '~/utils/contributors'
import { getMergedPullRequestCount, groupByWeek } from '#shared/utils/contributor-stats'

const { entries, kind, weekCount } = defineProps<{
  entries: RankedContributor[]
  kind: ContributionKind | null
  /** Points that a full-width bar stands for. */
  maxPoints: number
  weekCount: number
}>()

const INITIAL_COUNT = 25
const PAGE_SIZE = 50

const list = useTemplateRef('list')
const pointsFormatter = useNumberFormatter({ maximumFractionDigits: 0 })
const visibleCount = shallowRef(INITIAL_COUNT)
const visibleEntries = computed(() => entries.slice(0, visibleCount.value))
const remainingCount = computed(() => Math.max(entries.length - visibleCount.value, 0))

watch(
  () => kind,
  () => {
    visibleCount.value = INITIAL_COUNT
  },
)

/** Moves focus to the first new row, where reading continues. */
async function showMore() {
  const firstNewRow = visibleCount.value
  visibleCount.value += PAGE_SIZE
  await nextTick()
  list.value?.children[firstNewRow]?.querySelector('a')?.focus({ preventScroll: true })
}

function formatPoints(points: number) {
  return pointsFormatter.value.format(Math.max(Math.round(points), 1))
}
</script>

<template>
  <div>
    <ol
      ref="list"
      role="list"
      class="m-0 list-none divide-y divide-border border-y border-border p-0"
    >
      <li
        v-for="{ contributor, points, position } in visibleEntries"
        :key="contributor.id"
        class="group relative grid grid-cols-[1.75rem_2.5rem_minmax(0,1fr)_auto] items-center gap-3 py-3 has-[:focus-visible]:(outline-2 outline-offset-2 outline-accent) md:grid-cols-[2.5rem_2.5rem_minmax(0,1fr)_8rem_4rem] md:gap-4"
      >
        <span class="text-end font-mono text-sm text-fg-subtle tabular-nums">
          {{ $n(position) }}
        </span>
        <ContributorAvatar :id="contributor.id" :size="40" />
        <div class="min-w-0">
          <p class="truncate font-mono">
            <NuxtLink
              :to="{ name: 'contributors-username', params: { username: contributor.login } }"
              prefetch-on="interaction"
              class="text-fg no-underline outline-none transition-colors duration-150 after:(absolute inset-0 content-['']) group-hover:text-accent"
            >
              {{ contributor.login }}
            </NuxtLink>
          </p>
          <dl class="m-0 mt-0.5 flex items-center gap-x-3 text-xs text-fg-muted tabular-nums">
            <div class="flex items-center gap-1">
              <dt>
                <span class="i-lucide:git-merge block size-3.5" aria-hidden="true" />
                <span class="sr-only">{{ $t('contributors.totals.pull_requests') }}</span>
              </dt>
              <dd class="m-0">{{ $n(getMergedPullRequestCount(contributor.counts)) }}</dd>
            </div>
            <div class="flex items-center gap-1">
              <dt>
                <span class="i-lucide:circle-dot block size-3.5" aria-hidden="true" />
                <span class="sr-only">{{ $t('contributors.totals.issues') }}</span>
              </dt>
              <dd class="m-0">{{ $n(contributor.counts.issues) }}</dd>
            </div>
            <div class="flex items-center gap-1">
              <dt>
                <span class="i-lucide:message-circle block size-3.5" aria-hidden="true" />
                <span class="sr-only">{{ $t('contributors.totals.comments') }}</span>
              </dt>
              <dd class="m-0">{{ $n(contributor.counts.comments) }}</dd>
            </div>
          </dl>
          <ContributorKindBar
            :days="contributor.days"
            :kind
            class="mt-2 min-w-1.5"
            :style="{ width: `${(points / maxPoints) * 100}%` }"
          />
        </div>
        <ContributorActivityChart
          :weeks="groupByWeek(contributor.days)"
          :kind
          :week-count
          class="h-8 w-full max-md:hidden"
        />
        <span class="text-end font-mono text-lg text-fg tabular-nums">
          {{ formatPoints(points) }}
          <span class="sr-only">{{ $t('contributors.points_label') }}</span>
        </span>
      </li>
    </ol>

    <div v-if="remainingCount > 0" class="mt-6 flex justify-center">
      <ButtonBase @click="showMore">
        {{ $t('contributors.leaderboard.show_more', { count: $n(remainingCount) }) }}
      </ButtonBase>
    </div>
  </div>
</template>
