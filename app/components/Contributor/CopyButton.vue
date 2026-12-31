<script setup lang="ts">
import type { IconClass } from '~/types'

const { text } = defineProps<{
  icon: IconClass
  label: string
  /** What ends up in the clipboard. */
  text: string
}>()

const { copied, copy } = useClipboard({ source: () => text, copiedDuring: 2000 })
</script>

<template>
  <span class="inline-flex">
    <ButtonBase :classicon="copied ? 'i-lucide:check' : icon" @click="copy()">
      {{ copied ? $t('common.copied') : label }}
    </ButtonBase>
    <span class="sr-only" role="status">{{ copied ? $t('common.copied') : '' }}</span>
  </span>
</template>
