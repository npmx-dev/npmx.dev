<template>
  <div role="status">
    <span class="sr-only">{{ $t('common.loading') }}</span>
    <div class="mb-8 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-5" aria-hidden="true">
      <div v-for="index in 5" :key="index" class="first:max-sm:col-span-2">
        <SkeletonBlock class="mb-1 h-8 w-20 sm:h-9" />
        <SkeletonBlock class="h-5 w-28 max-w-full" />
      </div>
    </div>
    <SkeletonBlock class="mb-4 h-10 w-full" aria-hidden="true" />
    <div class="grid h-105 place-items-center sm:h-150" aria-hidden="true">
      <SkeletonBlock class="size-80 max-w-full rounded-full! sm:h-110 sm:w-4/5" />
    </div>
  </div>
</template>
