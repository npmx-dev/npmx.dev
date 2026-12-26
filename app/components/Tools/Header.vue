<script setup lang="ts">
defineProps<{
  title: string
}>()
</script>

<template>
  <div class="flex items-center gap-2 min-w-0">
    <NuxtLink
      :to="{ name: 'tools' }"
      class="text-lg font-medium hover:text-fg-muted transition-colors shrink-0"
    >
      {{ $t('tools.title') }}
    </NuxtLink>
    <span class="text-fg-subtle shrink-0">/</span>
    <h1 class="text-sm text-fg-muted shrink-0">{{ title }}</h1>
  </div>
</template>
