<script setup lang="ts">
defineProps<{
  noTooltip?: boolean
}>()
</script>
<template>
  <NoodleChristmasArt v-if="noTooltip" class="mx-auto w-full h-auto max-w-full" />
  <TooltipApp
    v-else
    interactive
    :tooltip-attr="{ class: 'w-[calc(100%-2rem)]! max-w-sm!' }"
    class="mb-2"
  >
    <template #content>
      <p class="text-sm font-medium text-fg mb-1">
        <span class="text-fg-subtle">
          Thank open source makers
          <br />
          <a
            href="https://merrychristmas.dev/"
            target="_blank"
            rel="noopener noreferrer"
            class="underline"
            >merrychristmas.dev</a
          >
        </span>
      </p>
    </template>
    <NoodleChristmasArt class="mx-auto w-80 sm:w-140 h-auto max-w-full" />
  </TooltipApp>
</template>
