<script setup lang="ts">
import type { ContributorsOverview } from '#shared/types/contributors'
import { createBloomImage } from '#shared/utils/contributor-crowd'

const { title } = defineProps<{
  title: string
}>()

const BLOOM_SIZE = { height: 580, width: 760 }

const { data: overview } = await useFetch<ContributorsOverview>('/api/contributor-stats')
const contributors = overview.value?.contributors ?? []
const bloom = contributors.length > 0 ? createBloomImage(contributors, BLOOM_SIZE) : undefined
const { format } = new Intl.NumberFormat('en-US')
</script>

<template>
  <OgLayout>
    <div class="flex h-full items-center justify-between">
      <div class="flex h-full flex-col justify-between px-15 py-12" :style="{ width: '440px' }">
        <OgBrand :height="48" />

        <div class="font-mono text-6xl leading-tight tracking-tighter">{{ title }}</div>

        <div class="text-3xl text-fg-muted">
          {{ contributors.length > 0 ? `${format(contributors.length)} contributors` : '' }}
        </div>
      </div>

      <img v-if="bloom" :src="bloom" :width="BLOOM_SIZE.width" :height="BLOOM_SIZE.height" />
    </div>
  </OgLayout>
</template>
