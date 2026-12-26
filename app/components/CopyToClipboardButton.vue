<script setup lang="ts">
import type { HTMLAttributes } from 'vue'

defineOptions({
  inheritAttrs: false,
})

const props = defineProps<{
  copied: boolean
  copyText?: string
  copiedText?: string
  ariaLabelCopy?: string
  ariaLabelCopied?: string
  buttonAttrs?: HTMLAttributes
}>()

const buttonCopyText = computed(() => props.copyText || $t('common.copy'))
const buttonCopiedText = computed(() => props.copiedText || $t('common.copied'))
const buttonAriaLabelCopy = computed(() => props.ariaLabelCopy || $t('common.copy'))
const buttonAriaLabelCopied = computed(() => props.ariaLabelCopied || $t('common.copied'))

const emit = defineEmits<{
  click: []
}>()

function handleClick() {
  emit('click')
}
</script>

<template>
  <div class="group relative" v-bind="$attrs">
    <slot />
    <HoverPill
      as="button"
      interactive
      type="button"
      @click="handleClick"
      :class="copied ? ['text-accent', $style.copiedBg] : 'text-fg-muted bg-bg border-border'"
      :aria-label="copied ? buttonAriaLabelCopied : buttonAriaLabelCopy"
      v-bind="buttonAttrs"
    >
      <span
        :class="copied ? 'i-lucide:check' : 'i-lucide:copy'"
        class="w-3.5 h-3.5"
        aria-hidden="true"
      />
      {{ copied ? buttonCopiedText : buttonCopyText }}
    </HoverPill>
  </div>
</template>

<style module>
.copiedBg {
  background-color: color-mix(in srgb, var(--accent) 10%, var(--bg));
}
</style>
