<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

defineOptions({
  inheritAttrs: false,
})

const props = withDefaults(
  defineProps<{
    /** Element rendered for the pill */
    as?: 'span' | 'button'
    /** Whether the pill receives pointer events on hover/focus */
    interactive?: boolean
    /** Label rendered via CSS generated content to keep surrounding text contiguous */
    label?: string
    /** Renders the pill as a link when provided */
    to?: RouteLocationRaw
  }>(),
  {
    as: 'span',
    interactive: false,
  },
)

const nuxtLinkComponent = resolveComponent('NuxtLink')
const tag = computed(() => (props.to ? nuxtLinkComponent : props.as))
</script>

<template>
  <component
    :is="tag"
    v-bind="$attrs"
    :to="to"
    class="absolute z-70 inset-is-0 top-full inline-flex items-center gap-1 px-2 py-1 rounded border text-xs font-mono whitespace-nowrap decoration-none transition-all duration-150 opacity-0 -translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 focus-visible:opacity-100 focus-visible:translate-y-0"
    :class="[
      $style.pill,
      interactive
        ? 'pointer-events-none group-hover:pointer-events-auto focus-visible:pointer-events-auto'
        : 'pointer-events-none',
    ]"
    :data-label="label"
  >
    <slot />
  </component>
</template>

<style module>
.pill {
  clip: rect(0 0 0 0);
  clip-path: inset(50%);
  height: 1px;
  overflow: hidden;
  width: 1px;
  transition:
    opacity 0.25s 0.1s,
    translate 0.15s 0.1s,
    clip 0.01s 0.34s allow-discrete,
    clip-path 0.01s 0.34s allow-discrete,
    height 0.01s 0.34s allow-discrete,
    width 0.01s 0.34s allow-discrete;
}

.pill[data-label]::after {
  content: attr(data-label);
}

:global(.group):hover .pill,
:global(.group):focus-within .pill,
.pill:focus-visible {
  clip: auto;
  clip-path: none;
  height: auto;
  overflow: visible;
  opacity: 1;
  translate: 0 0;
  width: auto;
  transition:
    opacity 0.15s,
    translate 0.15s;
}

@media (hover: none) {
  .pill {
    display: none;
  }
}
</style>
