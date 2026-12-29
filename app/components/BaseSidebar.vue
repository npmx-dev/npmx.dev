<script setup lang="ts">
import { breakpointsTailwind } from '@vueuse/core'
import { args } from 'valibot'

const { align: alignment = 'start', breakpoint = 'md' } = defineProps<{
  /** at which side is the sidebar aligned, start (left) or end (right) in left to right reading mode */
  align?: 'start' | 'end'
  /**
   * the breakpoint at which the sidebar will always be visible
   */
  breakpoint?: keyof typeof breakpointsTailwind
}>()

const { smaller } = useBreakpoints(breakpointsTailwind)

const isPopover = smaller(breakpoint)
</script>
<template>
  <!-- hidden lg:block  -->
  <aside
    ref="aside"
    class="w-64 xl:w-72 shrink-0 border-border bg-inherit text-inherit"
    :class="{
      'border-is popover-end': alignment == 'end',
      'border-ie popover-start ': alignment == 'start',
      'ms-auto': alignment == 'end' && isPopover,
      'h-dvh popover-anim': isPopover,
    }"
    :popover="isPopover ? 'auto' : undefined"
  >
    <slot />
  </aside>
</template>
<style scoped>
[popover] {
  &.popover-anim {
    @apply block invisible opacity-0 z-50 open:visible open:opacity-100 motion-reduce:transition-none;
    transition-property: opacity, translate, visibility, overlay;
    transition-duration: 150ms;
    transition-behavior: allow-discrete;
    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  }

  &.popover-start {
    @apply -translate-x-full rtl:translate-x-full open:translate-x-0 starting:open:-translate-x-full rtl:starting:open:translate-x-full;
  }

  &.popover-end {
    @apply translate-x-full rtl:-translate-x-full open:translate-x-0 starting:open:translate-x-full rtl:starting:open:-translate-x-full;
  }
}
</style>
