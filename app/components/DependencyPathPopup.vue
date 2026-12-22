<script setup lang="ts">
import { autoUpdate, flip, offset, shift, useFloating } from '@floating-ui/vue'
import { onKeyDown } from '@vueuse/core'
import { UseFocusTrap } from '@vueuse/integrations/useFocusTrap/component'

interface PathItem {
  name: string
  version?: string | null
  /** The package is not on the registry, so there is no page to link to */
  nonRegistry?: boolean
}

const props = withDefaults(
  defineProps<{
    /** Dependency path down to the package, as "name@version" strings or parsed items */
    path: readonly (string | PathItem)[]
    /** Mark the last package as problematic (e.g. vulnerable or deprecated) */
    flagged?: boolean
  }>(),
  { flagged: true },
)

const isOpen = shallowRef(false)
const popupEl = useTemplateRef('popupEl')
const buttonEl = useTemplateRef('buttonEl')

const { floatingStyles } = useFloating(buttonEl, popupEl, {
  strategy: 'fixed',
  placement: 'bottom-start',
  transform: false,
  whileElementsMounted: autoUpdate,
  middleware: [offset(4), flip(), shift({ padding: 8 })],
})

function closePopup() {
  isOpen.value = false
}

// Close popup on click outside
onClickOutside(popupEl, () => {
  if (isOpen.value) closePopup()
})

onKeyDown(
  'Escape',
  e => {
    e.preventDefault()
    closePopup()
  },
  { dedupe: true, target: popupEl },
)

useEventListener('scroll', closePopup, { passive: true })

function togglePopup() {
  isOpen.value = !isOpen.value
}

// Parse package string "name@version" into { name, version }
function parsePackageString(pkg: string): PathItem {
  const atIndex = pkg.lastIndexOf('@')
  if (atIndex > 0) {
    return { name: pkg.slice(0, atIndex), version: pkg.slice(atIndex + 1) }
  }
  return { name: pkg, version: '' }
}

const pathItems = computed(() =>
  props.path.map(item => {
    const { name, version, nonRegistry } =
      typeof item === 'string' ? parsePackageString(item) : item
    return { name, version, nonRegistry, label: version ? `${name}@${version}` : name }
  }),
)
</script>

<template>
  <div class="relative">
    <!-- Path badge button -->
    <button
      ref="buttonEl"
      type="button"
      class="path-badge font-mono text-3xs px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-400 transition-all duration-200 ease-out whitespace-nowrap flex items-center gap-1 hover:bg-amber-500/20 hover:border-amber-500/50"
      :aria-expanded="isOpen"
      @click.stop="togglePopup"
    >
      <span class="i-lucide:network w-3 h-3" aria-hidden="true" />
      <span>{{ $t('package.vulnerabilities.path') }}</span>
    </button>

    <!-- Tree popup -->
    <div
      v-if="isOpen"
      ref="popupEl"
      class="fixed z-[100] bg-bg-elevated border border-border rounded-lg shadow-xl p-3 min-w-64 max-w-sm"
      :style="floatingStyles"
    >
      <UseFocusTrap :options="{ immediate: true }">
        <ul class="list-none m-0 p-0 space-y-0.5">
          <li
            v-for="(item, idx) in pathItems"
            :key="idx"
            class="font-mono text-xs"
            :style="{ paddingLeft: `${idx * 12}px` }"
          >
            <span v-if="idx > 0" class="text-fg-subtle me-1">└─</span>
            <span
              v-if="item.nonRegistry"
              :class="idx === path.length - 1 ? 'text-fg font-medium' : 'text-fg-muted'"
            >
              {{ item.label }}
            </span>
            <NuxtLink
              v-else
              :to="packageRoute(item.name, item.version)"
              prefetch-on="interaction"
              class="hover:underline"
              :class="idx === path.length - 1 ? 'text-fg font-medium' : 'text-fg-muted'"
              @click="closePopup"
            >
              {{ item.label }}
            </NuxtLink>
            <span v-if="flagged && idx === path.length - 1" class="ms-1 text-amber-500">⚠</span>
          </li>
        </ul>
      </UseFocusTrap>
    </div>
  </div>
</template>
