<script setup lang="ts">
import type { RouteNamedMap } from 'vue-router/auto-routes'

defineProps<{
  tree: PackageFileTree[]
  currentPath: string
  baseUrl: string
  baseRoute: Pick<RouteNamedMap['code'], 'params'>
  loadingDirs?: ReadonlySet<string>
}>()

const emit = defineEmits<{
  expandDir: [path: string]
}>()

const isOpen = shallowRef(false)

// Close drawer on navigation
const route = useRoute()
watch(
  () => route.fullPath,
  () => {
    isOpen.value = false
  },
)

const isLocked = useScrollLock(document)
// Prevent body scroll when drawer is open
watch(isOpen, open => (isLocked.value = open))

function toggle() {
  isOpen.value = !isOpen.value
}

defineExpose({
  toggle,
})
</script>

<template>
  <!-- Backdrop -->
  <Transition
    enter-active-class="transition-opacity duration-200"
    enter-from-class="opacity-0"
    enter-to-class="opacity-100"
    leave-active-class="transition-opacity duration-200"
    leave-from-class="opacity-100"
    leave-to-class="opacity-0"
  >
    <div v-if="isOpen" class="md:hidden fixed inset-0 z-40 bg-black/50" @click="isOpen = false" />
  </Transition>

  <!-- Drawer -->
  <Transition
    enter-active-class="transition-transform duration-200"
    enter-from-class="-translate-x-full"
    enter-to-class="translate-x-0"
    leave-active-class="transition-transform duration-200"
    leave-from-class="translate-x-0"
    leave-to-class="-translate-x-full"
  >
    <aside
      v-if="isOpen"
      class="md:hidden fixed inset-y-0 inset-is-0 z-50 w-72 bg-bg-subtle border-ie border-border overflow-y-auto"
    >
      <div
        class="sticky top-0 z-10 bg-bg-subtle border-b border-border px-4 py-3 flex items-center justify-start"
      >
        <span class="font-mono text-sm text-fg-muted">{{ $t('code.files_label') }}</span>
        <span aria-hidden="true" class="flex-shrink-1 flex-grow-1" />
        <ButtonBase
          :aria-label="$t('code.close_tree')"
          @click="isOpen = false"
          classicon="i-lucide:x"
        />
      </div>
      <CodeFileTree
        :tree="tree"
        :current-path="currentPath"
        :base-url="baseUrl"
        :base-route="baseRoute"
        :loading-dirs="loadingDirs"
        @expand-dir="emit('expandDir', $event)"
      />
    </aside>
  </Transition>
</template>
