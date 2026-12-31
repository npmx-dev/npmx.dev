<script setup lang="ts">
import type { ResolvedAuthor } from '#shared/schemas/blog'

const props = defineProps<{
  author: Partial<ResolvedAuthor> & Pick<ResolvedAuthor, 'name' | 'avatar'>
  size?: 'sm' | 'md' | 'lg'
}>()

const SIZES = {
  sm: { px: 32, classes: 'w-8 h-8 text-sm' },
  md: { px: 40, classes: 'w-10 h-10 text-lg' },
  lg: { px: 48, classes: 'w-12 h-12 text-xl' },
} as const

const sizeConfig = computed(() => SIZES[props.size ?? 'md'])

const initials = computed(() =>
  props.author.name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2),
)
</script>

<template>
  <div
    class="shrink-0 flex items-center justify-center border border-border rounded-full bg-bg-muted overflow-hidden"
    :class="[sizeConfig.classes]"
  >
    <img
      v-if="author.avatar"
      :src="author.avatar"
      :alt="author.name"
      :width="sizeConfig.px"
      :height="sizeConfig.px"
      class="w-full h-full object-cover"
    />
    <span v-else class="text-fg-subtle font-mono" aria-hidden="true">
      {{ initials }}
    </span>
  </div>
</template>
