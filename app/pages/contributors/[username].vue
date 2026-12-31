<script setup lang="ts">
import { NPMX_SITE } from '#shared/utils/constants'
import { formatJoined, getWeekCount, groupByWeek } from '#shared/utils/contributor-stats'

const route = useRoute('contributors-username')
const username = computed(() => route.params.username)

const { profile, request } = useContributorProfile(username)
if (!profile.value) await request

if (!profile.value) {
  const isMissing = request.error.value?.status === 404
  throw createError({
    status: isMissing ? 404 : 503,
    message: isMissing
      ? $t('contributors.profile.not_found', { name: username.value })
      : $t('contributors.unavailable.title'),
  })
}

const contributor = computed(() => profile.value!.contributor)
const weeks = computed(() => groupByWeek(contributor.value.days))

const profileUrl = computed(() => `${NPMX_SITE}/contributors/${contributor.value.login}`)

useHead({
  link: [{ rel: 'canonical', href: profileUrl }],
})

useSeoMeta({
  title: () => `${contributor.value.login} - ${$t('contributors.title')} - npmx`,
  ogTitle: () => $t('contributors.profile.meta_title', { name: contributor.value.login }),
  description: () => $t('contributors.profile.meta_title', { name: contributor.value.login }),
  ogDescription: () => $t('contributors.meta_description'),
})

defineOgImage(
  'Contributor.takumi',
  {
    id: () => contributor.value.id,
    joined: () =>
      formatJoined(profile.value!.joinOrder, profile.value!.startDate, contributor.value.joinedAt),
    login: () => contributor.value.login,
  },
  { alt: () => $t('contributors.profile.meta_title', { name: contributor.value.login }) },
)
</script>

<template>
  <main v-if="profile" class="container w-full flex-1 overflow-x-hidden py-12 sm:py-16">
    <LinkBase
      :to="{ name: 'contributors' }"
      class="mb-10 text-sm"
      classicon="i-lucide:users"
      no-underline
    >
      {{ $t('contributors.profile.all') }}
    </LinkBase>

    <ContributorSampleNotice v-if="isSampleContributor(contributor)" class="mb-10" />

    <header class="mb-14 flex flex-col gap-6 sm:flex-row sm:items-center">
      <ContributorAvatar :id="contributor.id" :size="112" />
      <div class="min-w-0 flex-1">
        <h1 class="break-words font-mono text-3xl font-medium sm:text-4xl">
          {{ contributor.login }}
        </h1>
        <p class="mt-2 text-lg text-fg-muted tabular-nums">
          {{
            $t('contributors.profile.position', {
              rank: $n(contributor.rank),
              total: $n(profile.contributorCount),
            })
          }}
        </p>
        <div class="mt-4 flex flex-wrap items-center gap-3">
          <LinkBase
            :to="`https://github.com/${contributor.login}`"
            variant="button-secondary"
            classicon="i-simple-icons:github"
          >
            {{ $t('common.view_on.github') }}
          </LinkBase>
          <ContributorCopyButton
            icon="i-lucide:link"
            :label="$t('contributors.profile.copy_link')"
            :text="profileUrl"
          />
        </div>
      </div>
      <p class="flex flex-col sm:items-end">
        <span class="font-mono text-5xl text-fg tabular-nums sm:text-6xl">
          {{ $n(contributor.score) }}
        </span>
        <span class="text-fg-muted">{{ $t('contributors.points_label') }}</span>
      </p>
    </header>

    <section aria-labelledby="activity-heading" class="mb-16">
      <h2 id="activity-heading" class="mb-4 text-lg uppercase tracking-wider text-fg">
        {{ $t('contributors.profile.activity') }}
      </h2>
      <ContributorActivity
        :start-date="profile.startDate"
        :week-count="getWeekCount(profile.dayCount)"
        :weeks
      />
    </section>

    <div class="mb-16 grid gap-x-16 gap-y-16 lg:grid-cols-2">
      <section aria-labelledby="breakdown-heading">
        <h2 id="breakdown-heading" class="mb-4 text-lg uppercase tracking-wider text-fg">
          {{ $t('contributors.profile.breakdown') }}
        </h2>
        <ContributorScoreBreakdown :counts="contributor.counts" />
      </section>

      <div class="space-y-16">
        <section aria-labelledby="highlights-heading">
          <h2 id="highlights-heading" class="mb-4 text-lg uppercase tracking-wider text-fg">
            {{ $t('contributors.profile.highlights') }}
          </h2>
          <ContributorHighlights
            :has-failed="request.status.value === 'error'"
            :highlights="profile.highlights"
            :weeks
            @retry="request.refresh()"
          />
        </section>

        <section aria-labelledby="card-heading">
          <h2 id="card-heading" class="mb-4 text-lg uppercase tracking-wider text-fg">
            {{ $t('contributors.profile.card') }}
          </h2>
          <ContributorReadmeCard :login="contributor.login" />
        </section>
      </div>
    </div>

    <ContributorNeighbors :next="profile.next" :previous="profile.previous" />
  </main>
</template>
