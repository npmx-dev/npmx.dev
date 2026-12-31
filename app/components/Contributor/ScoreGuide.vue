<script setup lang="ts">
import { SCORE_RULES } from '#shared/utils/contributor-stats'

const { countLabels } = useContributionLabels()
</script>

<template>
  <div>
    <dl class="m-0 space-y-2 text-sm">
      <div v-for="rule in SCORE_RULES" :key="rule.count" class="flex items-center gap-2">
        <dt class="flex min-w-0 flex-1 items-center gap-2 text-fg-muted">
          <span
            class="size-2 shrink-0 rounded-full"
            :class="
              rule.kind
                ? KIND_BACKGROUND_CLASSES[rule.kind]
                : 'bg-fg-subtle forced-color-adjust-none'
            "
            aria-hidden="true"
          />
          {{ countLabels[rule.count] }}
        </dt>
        <dd class="m-0 font-mono text-fg tabular-nums">{{ $n(rule.points) }}</dd>
      </div>
    </dl>
    <p class="mt-4 text-sm leading-relaxed text-fg-muted">
      {{ $t('contributors.score.helpful') }}
    </p>
    <p class="mt-4 text-sm leading-relaxed text-fg-muted">
      <i18n-t keypath="contributors.score.missing" tag="span" scope="global">
        <template #issue>
          <LinkBase to="https://github.com/npmx-dev/npmx.dev/issues/1281">
            {{ $t('contributors.score.missing_link') }}
          </LinkBase>
        </template>
      </i18n-t>
    </p>
  </div>
</template>
