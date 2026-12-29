import type { ContributionCounts, ContributionKind } from '#shared/types/contributors'

export function useContributionLabels() {
  const { t } = useI18n()

  const kindLabels = computed<Record<ContributionKind, string>>(() => ({
    community: t('contributors.kinds.community'),
    features: t('contributors.kinds.features'),
    fixes: t('contributors.kinds.fixes'),
    upkeep: t('contributors.kinds.upkeep'),
  }))

  const countLabels = computed<Record<keyof ContributionCounts, string>>(() => ({
    chores: t('contributors.counts.chores'),
    comments: t('contributors.counts.comments'),
    commits: t('contributors.counts.commits'),
    docs: t('contributors.counts.docs'),
    features: t('contributors.counts.features'),
    fixes: t('contributors.counts.fixes'),
    helpfulComments: t('contributors.counts.helpful_comments'),
    helpfulIssues: t('contributors.counts.helpful_issues'),
    issues: t('contributors.counts.issues'),
    reactions: t('contributors.counts.reactions'),
  }))

  return { countLabels, kindLabels }
}
