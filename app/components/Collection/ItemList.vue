<script setup lang="ts">
import type { NpmSearchResult } from '#shared/types'
import type { CollectionItemView, CollectionUnavailableReason } from '#shared/types/social'

const { packages } = defineProps<{
  items: CollectionItemView[]
  /** Card metadata by package name; a package without it shows as a plain row */
  packages?: ReadonlyMap<string, NpmSearchResult>
  /** Card metadata is still loading */
  loading?: boolean
}>()

const collectionTitle = useCollectionTitle()

// Keyword buttons filter search results, which a collection doesn't have
function cardResult(packageName: string) {
  const result = packages?.get(packageName)
  return result && { ...result, package: { ...result.package, keywords: undefined } }
}

// Static keys so the i18n unused-key check can see them
const unavailableText = (reason: CollectionUnavailableReason | undefined) =>
  reason === 'hidden'
    ? $t('collections.unavailable.hidden')
    : $t('collections.unavailable.unresolvable')
</script>

<template>
  <!-- role: Safari drops list semantics from list-style: none -->
  <ol role="list" class="m-0 flex list-none flex-col gap-3 p-0" :aria-busy="loading || undefined">
    <li v-for="(item, index) in items" :key="`${index}:${item.subjectRef}`">
      <div v-if="item.kind === 'package' && cardResult(item.packageName)">
        <PackageCard :result="cardResult(item.packageName)!" heading-level="h2">
          <template v-if="item.note" #annotation>
            <!-- Stays beside the name while ~15rem remain, then wraps below -->
            <CollectionItemNote class="flex-1 basis-60">{{ item.note }}</CollectionItemNote>
          </template>
        </PackageCard>
      </div>

      <!-- Card metadata on its way: shaped like the card, with the name and note already real -->
      <div
        v-else-if="item.kind === 'package' && loading"
        class="bg-bg-subtle border border-border rounded-lg p-4 sm:p-6"
      >
        <div class="mb-4 flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 class="font-mono text-sm sm:text-base font-medium min-w-0 break-all">
            <NuxtLink :to="packageRoute(item.packageName)" class="decoration-none" dir="ltr">
              {{ item.packageName }}
            </NuxtLink>
          </h2>
          <CollectionItemNote v-if="item.note" class="flex-1 basis-60">
            {{ item.note }}
          </CollectionItemNote>
        </div>
        <div aria-hidden="true">
          <SkeletonBlock class="h-3.5 sm:h-5 w-full sm:w-3/4 max-w-xl mb-2 sm:mb-3" />
          <div class="flex flex-wrap items-center gap-x-3 sm:gap-x-4 gap-y-2">
            <SkeletonBlock class="h-4 w-12" />
            <SkeletonBlock class="h-4 w-20" />
            <SkeletonBlock class="h-4 w-28 sm:ms-auto" />
          </div>
        </div>
      </div>

      <!-- No card metadata, e.g. not indexed yet or doesn't exist -->
      <div
        v-else-if="item.kind === 'package'"
        class="flex flex-col gap-1 rounded-lg border border-border bg-bg-subtle p-4"
      >
        <h2 class="flex min-w-0">
          <LinkBase
            :to="packageRoute(item.packageName)"
            class="font-mono font-medium truncate min-w-0"
            dir="ltr"
          >
            {{ item.packageName }}
          </LinkBase>
        </h2>
        <CollectionItemNote v-if="item.note">{{ item.note }}</CollectionItemNote>
      </div>

      <div
        v-else-if="item.kind === 'collection'"
        class="flex flex-col gap-1 rounded-lg border border-dashed border-border p-4 break-words"
      >
        <div v-if="item.collection" class="flex flex-col gap-1">
          <p class="font-mono text-xs uppercase tracking-wide text-fg-subtle">
            {{ $t('collections.includes') }}
          </p>
          <h2>
            <LinkBase
              :to="{
                name: 'collections-identifier-rkey',
                params: { identifier: item.collection.handle, rkey: item.collection.rkey },
              }"
              class="font-mono font-medium max-w-full"
            >
              <span class="min-w-0">{{ collectionTitle(item.collection) }}</span>
            </LinkBase>
          </h2>
          <p class="font-mono text-sm text-fg-muted">
            {{ $t('collections.by', { handle: item.collection.handle }) }} ·
            {{
              $t(
                'collections.item_count',
                { count: $n(item.collection.itemCount) },
                item.collection.itemCount,
              )
            }}
          </p>
        </div>
        <template v-else>
          <h2 class="font-mono font-medium">{{ $t('collections.unavailable_collection') }}</h2>
          <p class="font-mono text-sm text-fg-subtle">
            {{ unavailableText(item.unavailableReason) }}
          </p>
        </template>
        <CollectionItemNote v-if="item.note">{{ item.note }}</CollectionItemNote>
      </div>

      <!-- Something we don't understand; show it so the author can fix it -->
      <div
        v-else
        class="flex flex-col gap-1 rounded-lg border border-dashed border-border bg-bg-subtle p-4"
      >
        <h2 class="font-mono text-xs text-fg-muted">{{ $t('collections.unknown_item') }}</h2>
        <p class="font-mono text-sm break-all">{{ item.subjectRef }}</p>
        <CollectionItemNote v-if="item.note">{{ item.note }}</CollectionItemNote>
      </div>
    </li>
  </ol>
</template>
