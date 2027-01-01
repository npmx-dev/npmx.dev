<script setup lang="ts">
import { breakpointsTailwind } from '@vueuse/core'

const {
  align = 'start',
  breakpoint = 'md',
  id,
  popoverClass = '',
  staticClass = '',
  hideOnRouteChange,
} = defineProps<{
  /** at which side is the sidebar aligned, start (left) or end (right) in left to right reading mode */
  align?: 'start' | 'end'
  /**
   * the breakpoint at which the sidebar will always be visible
   */
  breakpoint?: keyof typeof breakpointsTailwind

  /**
   * the id for the sidebar to use the native popover api, use `useId` to create the id to avoid conflicts
   */
  id?: string
  /**
   * css classes that will be applied when the sidebar is in popover mode
   */
  popoverClass?: string
  /**
   * css classes that will be applied when the sidebar isn't in popover mode
   */
  staticClass?: string
  /**
   * hide the sidebar when the route changes (smaller screens only)
   */
  hideOnRouteChange?: boolean
}>()

defineOptions({
  inheritAttrs: false,
})

const { smaller } = useBreakpoints(breakpointsTailwind)

/**
 * whether the sidebar is in popover mode, this can be used to determine whether to show a toggle button, it's not whether it's open or not
 */
const isPopover = smaller(() => breakpoint)

const sidebar = useTemplateRef('aside')

/**
 * toggle showing the sidebar when in popover mode
 */
function toggle() {
  if (isPopover.value) {
    return sidebar.value?.togglePopover()
  }
}

/**
 * show the sidebar when in popover mode
 */
function show() {
  if (isPopover.value) {
    return sidebar.value?.showPopover()
  }
}
/**
 * hide the sidebar when in popover mode
 */
function hide() {
  if (isPopover.value) {
    return sidebar.value?.hidePopover()
  }
}

// close on route change
const route = useRoute()

watch(route, () => {
  if (hideOnRouteChange) {
    hide()
  }
})

// locking scrolling (won't prevent scrolling deeper elements)
const isLocked = useScrollLock(import.meta.client ? document : null)

function onToggled(event: ToggleEvent) {
  isLocked.value = event.newState == 'open'
}

watch(isPopover, value => {
  if (!value) {
    isLocked.value = false
  }
})
defineExpose({
  /**
   * whether the sidebar is in popover mode, this can be used to determine whether to show a toggle button, it's not whether it's open or not
   */
  isPopover,
  /**
   * toggle showing the sidebar when in popover mode
   */
  toggle,
  /**
   * show the sidebar when in popover mode
   */
  show,
  /**
   * hide the sidebar when in popover mode
   */
  hide,
})
</script>
<template>
  <Teleport to="body" :disabled="!isPopover">
    <aside
      ref="aside"
      class="w-64 xl:w-72 shrink-0 border-border bg-bg text-fg"
      :class="{
        'border-ie popover-start': align == 'start',
        'border-is popover-end': align == 'end',
        'ms-auto': align == 'end' && isPopover,
        'h-dvh popover-anim': isPopover,
        [popoverClass]: isPopover,
        [staticClass]: !isPopover,
      }"
      :id
      :popover="isPopover ? 'auto' : undefined"
      @toggle="onToggled"
      v-bind="$attrs"
    >
      <slot :isPopover :toggle :hide :show :id />
    </aside>
  </Teleport>
</template>
<style scoped>
[popover] {
  &.popover-anim {
    @apply block invisible opacity-0 z-50 open:visible open:opacity-100 motion-reduce:transition-none;
    transition-property: opacity, translate, visibility, overlay;
    transition-duration: 200ms;
    transition-behavior: allow-discrete;

    &::backdrop {
      @apply bg-black/50;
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
