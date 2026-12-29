<script setup lang="ts">
const { id, size } = defineProps<{
  id: number
  /** Width and height in pixels. */
  size: number
}>()

const src = computed(() => getContributorAvatarUrl(id, size * 2))
</script>

<template>
  <img
    :src
    alt=""
    :width="size"
    :height="size"
    :style="{ width: `${size}px`, height: `${size}px` }"
    class="block shrink-0 rounded-full bg-bg-muted object-cover"
    loading="lazy"
    decoding="async"
  />
</template>
