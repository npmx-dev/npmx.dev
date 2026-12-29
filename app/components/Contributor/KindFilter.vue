<script setup lang="ts">
import type { ContributionKind } from '#shared/types/contributors'
import { CONTRIBUTION_KINDS } from '#shared/utils/contributor-stats'

const kind = defineModel<ContributionKind | null>({ required: true })

const { t } = useI18n()
const { kindLabels } = useContributionLabels()
const name = useId()

const options = computed(() => [
  { kind: null, label: t('contributors.kinds.all') },
  ...CONTRIBUTION_KINDS.map(value => ({ kind: value, label: kindLabels.value[value] })),
])
</script>

<template>
  <fieldset
    class="m-0 inline-flex min-w-0 flex-wrap items-center gap-1 rounded-md border border-border-subtle bg-bg-subtle p-0.5 max-sm:flex max-sm:justify-center"
  >
    <legend class="sr-only">{{ $t('contributors.kinds.label') }}</legend>
    <label v-for="option in options" :key="option.kind ?? 'all'" class="cursor-pointer">
      <input
        type="radio"
        class="peer sr-only"
        :name
        :value="option.kind ?? 'all'"
        :checked="kind === option.kind"
        @change="kind = option.kind"
      />
      <span
        class="flex min-h-8.5 items-center gap-1.5 rounded border border-transparent px-2 font-mono text-xs text-fg-subtle transition-colors duration-150 hover:text-fg peer-checked:(border-border bg-bg text-fg) peer-focus-visible:(outline-2 outline-offset-2 outline-accent) forced-colors:peer-checked:outline-1"
      >
        <span
          v-if="option.kind"
          class="size-2 rounded-full"
          :class="KIND_BACKGROUND_CLASSES[option.kind]"
          aria-hidden="true"
        />
        {{ option.label }}
      </span>
    </label>
  </fieldset>
</template>
