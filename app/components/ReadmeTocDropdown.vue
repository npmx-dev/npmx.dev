<script setup lang="ts">
import type { TocItem } from '#shared/types/readme'
import { onClickOutside, useEventListener } from '@vueuse/core'

const props = defineProps<{
  toc: TocItem[]
  activeId?: string | null
}>()

interface TocNode extends TocItem {
  children: TocNode[]
}

function buildTocTree(items: TocItem[]): TocNode[] {
  const result: TocNode[] = []
  const stack: TocNode[] = []

  for (const item of items) {
    const node: TocNode = { ...item, children: [] }

    // Find parent: look for the last item with smaller depth
    while (stack.length > 0 && stack[stack.length - 1]!.depth >= item.depth) {
      stack.pop()
    }

    if (stack.length === 0) {
      result.push(node)
    } else {
      stack[stack.length - 1]!.children.push(node)
    }

    stack.push(node)
  }

  return result
}

const tocTree = computed(() => buildTocTree(props.toc))

// Create a map from id to index for efficient lookup
const idToIndex = computed(() => {
  const map = new Map<string, number>()
  props.toc.forEach((item, index) => map.set(item.id, index))
  return map
})

const listRef = useTemplateRef('listRef')
const triggerRef = useTemplateRef('triggerRef')
const isOpen = shallowRef(false)
const highlightedIndex = shallowRef(-1)

const dropdownPosition = shallowRef<{ top: number; right: number } | null>(null)

function getDropdownStyle(): Record<string, string> {
  if (!dropdownPosition.value) return {}
  return {
    top: `${dropdownPosition.value.top}px`,
    right: `${document.documentElement.clientWidth - dropdownPosition.value.right}px`,
  }
}

// Close on scroll (but not when scrolling inside the dropdown)
function handleScroll(event: Event) {
  if (!isOpen.value) return
  if (listRef.value && event.target instanceof Node && listRef.value.contains(event.target)) {
    return
  }
  close()
}
useEventListener('scroll', handleScroll, { passive: true })

// Generate unique ID for accessibility
const inputId = useId()
const listboxId = `${inputId}-toc-listbox`

function toggle() {
  if (isOpen.value) {
    close()
  } else {
    const rect = triggerRef.value?.getBoundingClientRect()
    if (rect) {
      dropdownPosition.value = {
        top: rect.bottom + 4,
        right: rect.right,
      }
    }
    isOpen.value = true
    // Highlight active item if any
    const activeIndex = idToIndex.value.get(props.activeId ?? '')
    highlightedIndex.value = activeIndex ?? 0
  }
}

function close() {
  isOpen.value = false
  highlightedIndex.value = -1
}

function select() {
  close()
  triggerRef.value?.focus()
}

function getIndex(id: string): number {
  return idToIndex.value.get(id) ?? -1
}

// Check for reduced motion preference
const prefersReducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')

onClickOutside(listRef, close, { ignore: [triggerRef] })

function handleKeydown(event: KeyboardEvent) {
  if (!isOpen.value) return

  const itemCount = props.toc.length

  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault()
      highlightedIndex.value = (highlightedIndex.value + 1) % itemCount
      break
    case 'ArrowUp':
      event.preventDefault()
      highlightedIndex.value =
        highlightedIndex.value <= 0 ? itemCount - 1 : highlightedIndex.value - 1
      break
    case 'Enter': {
      event.preventDefault()
      const item = props.toc[highlightedIndex.value]
      if (item) {
        select()
        void navigateTo(`#${item.id}`)
      }
      break
    }
    case 'Escape':
      close()
      triggerRef.value?.focus()
      break
  }
}

const itemScrollIntoView = (index: number) => {
  const item = props.toc[index]
  if (!item) return
  const el = document.getElementById(`${listboxId}-${item.id}`)
  if (el) {
    el.scrollIntoView({ block: 'nearest' })
  }
}

watch(
  [isOpen, highlightedIndex],
  ([open, index]) => {
    if (open && index >= 0) {
      itemScrollIntoView(index)
    }
  },
  {
    flush: 'post',
  },
)
</script>

<template>
  <ButtonBase
    ref="triggerRef"
    type="button"
    :aria-expanded="isOpen"
    aria-haspopup="listbox"
    :aria-label="$t('package.readme.toc_title')"
    :aria-controls="isOpen ? listboxId : undefined"
    @click="toggle"
    @keydown="handleKeydown"
    classicon="i-lucide:list"
    class="px-2.5"
    block
    v-bind="$attrs"
  >
    <span
      class="i-lucide:chevron-down w-3 h-3"
      :class="[
        { 'rotate-180': isOpen },
        prefersReducedMotion ? '' : 'transition-transform duration-200',
      ]"
      aria-hidden="true"
    />
  </ButtonBase>

  <Teleport to="body">
    <Transition
      :enter-active-class="prefersReducedMotion ? '' : 'transition-opacity duration-150'"
      :enter-from-class="prefersReducedMotion ? '' : 'opacity-0'"
      enter-to-class="opacity-100"
      :leave-active-class="prefersReducedMotion ? '' : 'transition-opacity duration-100'"
      leave-from-class="opacity-100"
      :leave-to-class="prefersReducedMotion ? '' : 'opacity-0'"
    >
      <div
        v-if="isOpen"
        :id="listboxId"
        ref="listRef"
        role="listbox"
        :aria-activedescendant="
          highlightedIndex >= 0 && toc[highlightedIndex]?.id
            ? `${listboxId}-${toc[highlightedIndex]?.id}`
            : undefined
        "
        :aria-label="$t('package.readme.toc_title')"
        :style="getDropdownStyle()"
        class="fixed bg-bg-subtle border border-border rounded-md shadow-lg z-50 max-h-80 overflow-y-auto w-56 overscroll-contain"
      >
        <template v-for="node in tocTree" :key="node.id">
          <NuxtLink
            :id="`${listboxId}-${node.id}`"
            :to="`#${node.id}`"
            role="option"
            :aria-selected="activeId === node.id"
            class="flex items-center gap-2 px-3 py-1.5 text-sm cursor-pointer transition-colors duration-150"
            :class="[
              activeId === node.id ? 'text-fg font-medium' : 'text-fg-muted',
              highlightedIndex === getIndex(node.id) ? 'bg-bg-elevated' : 'hover:bg-bg-elevated',
            ]"
            dir="auto"
            @click="select()"
            @mouseenter="highlightedIndex = getIndex(node.id)"
          >
            <span class="truncate">{{ node.text }}</span>
          </NuxtLink>

          <template v-for="child in node.children" :key="child.id">
            <NuxtLink
              :id="`${listboxId}-${child.id}`"
              :to="`#${child.id}`"
              role="option"
              :aria-selected="activeId === child.id"
              class="flex items-center gap-2 px-3 py-1.5 ps-6 text-sm cursor-pointer transition-colors duration-150"
              :class="[
                activeId === child.id ? 'text-fg font-medium' : 'text-fg-subtle',
                highlightedIndex === getIndex(child.id) ? 'bg-bg-elevated' : 'hover:bg-bg-elevated',
              ]"
              dir="auto"
              @click="select()"
              @mouseenter="highlightedIndex = getIndex(child.id)"
            >
              <span class="truncate">{{ child.text }}</span>
            </NuxtLink>

            <NuxtLink
              v-for="grandchild in child.children"
              :id="`${listboxId}-${grandchild.id}`"
              :to="`#${grandchild.id}`"
              :key="grandchild.id"
              role="option"
              :aria-selected="activeId === grandchild.id"
              class="flex items-center gap-2 px-3 py-1.5 ps-9 text-sm cursor-pointer transition-colors duration-150"
              :class="[
                grandchild.id === activeId ? 'text-fg font-medium' : 'text-fg-subtle',
                highlightedIndex === getIndex(grandchild.id)
                  ? 'bg-bg-elevated'
                  : 'hover:bg-bg-elevated',
              ]"
              dir="auto"
              @click="select()"
              @mouseenter="highlightedIndex = getIndex(grandchild.id)"
            >
              <span class="truncate">{{ grandchild.text }}</span>
            </NuxtLink>
          </template>
        </template>
      </div>
    </Transition>
  </Teleport>
</template>
