<script setup lang="ts">
import type { ContributorsOverview } from '#shared/types/contributors'
import { createCrowdImage } from '#shared/utils/contributor-crowd'

const { id, joined, login } = defineProps<{
  id: number
  joined: string
  login: string
}>()

const BLOOM_SIZE = { height: 520, width: 620 }

const { data: overview } = await useFetch<ContributorsOverview>('/api/contributor-stats')
const crowd = overview.value
  ? createCrowdImage(overview.value.contributors, login, BLOOM_SIZE)
  : undefined
</script>

<template>
  <OgLayout>
    <div class="flex h-full items-center justify-between">
      <div class="flex h-full flex-col justify-between px-15 py-12" :style="{ width: '560px' }">
        <OgBrand :height="48" />

        <div class="flex flex-col gap-7">
          <img
            :src="getContributorAvatarUrl(id, 400)"
            width="168"
            height="168"
            class="rounded-full"
          />
          <div
            class="font-mono leading-none tracking-tighter"
            :style="{
              fontSize: login.length > 14 ? '38px' : '56px',
              lineClamp: 1,
              textOverflow: 'ellipsis',
            }"
          >
            {{ login }}
          </div>
        </div>

        <div class="text-2xl text-fg-muted">{{ joined }}</div>
      </div>

      <img
        v-if="crowd"
        :src="crowd"
        :width="BLOOM_SIZE.width"
        :height="BLOOM_SIZE.height"
        :style="{ marginRight: '20px' }"
      />
    </div>
  </OgLayout>
</template>
