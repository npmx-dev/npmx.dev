<script setup lang="ts">
import type { ContributorStats } from '#shared/types/contributors'
import type { ContributorRecordId } from '~/utils/contributors'

const { contributors } = defineProps<{
  contributors: ContributorStats[]
}>()

const { t } = useI18n()

const records = computed(() => getContributorRecords(contributors))
const labels = computed<Record<ContributorRecordId, string>>(() => ({
  comments: t('contributors.records.comments'),
  docs: t('contributors.records.docs'),
  features: t('contributors.records.features'),
  fixes: t('contributors.records.fixes'),
  helpfulIssues: t('contributors.records.helpful_issues'),
  reactions: t('contributors.records.reactions'),
  streak: t('contributors.records.streak'),
}))
</script>

<template>
  <ul class="m-0 list-none space-y-4 p-0">
    <li v-for="{ contributor, id, value } in records" :key="id" class="flex items-center gap-3">
      <ContributorAvatar :id="contributor.id" :size="32" />
      <div class="min-w-0 flex-1">
        <p class="text-sm text-fg-muted">{{ labels[id] }}</p>
        <p class="truncate font-mono text-sm">
          <LinkBase
            :to="{ name: 'contributors-username', params: { username: contributor.login } }"
            no-underline
          >
            {{ contributor.login }}
          </LinkBase>
        </p>
      </div>
      <span class="font-mono text-fg tabular-nums">{{ $n(value) }}</span>
    </li>
  </ul>
</template>
