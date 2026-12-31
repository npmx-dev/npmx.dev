<script setup lang="ts">
defineProps<{
  viewMode?: ViewMode
}>()

const { selectedPackages, clearSelectedPackages, selectedPackagesParam } = usePackageSelection()

const { data, pending } = useAsyncData(
  async () => {
    const results = await Promise.all(
      selectedPackages.value.map(name =>
        $fetch<NpmSearchResult['package']>(`/api/registry/package-meta/${encodeURIComponent(name)}`)
          .then(response => ({ package: response }))
          .catch(() => null),
      ),
    )
    return results.filter(result => result !== null)
  },
  {
    default: () => [],
  },
)
</script>

<template>
  <section>
    <header class="mb-6 flex items-center justify-end">
      <div class="flex items-center gap-2">
        <ButtonBase variant="secondary" @click="clearSelectedPackages">
          {{ $t('filters.clear_all') }}
        </ButtonBase>
        <LinkBase
          :to="{ name: 'compare', query: { packages: selectedPackagesParam } }"
          variant="button-primary"
          classicon="i-lucide:git-compare"
        >
          {{ $t('package.links.compare') }}
        </LinkBase>
        <CollectionAddButton :packages="selectedPackages" />
      </div>
    </header>

    <p class="text-fg-muted text-sm font-mono">
      {{ $t('action_bar.selection', selectedPackages.length) }}
    </p>

    <div class="mt-6">
      <div v-if="pending" class="flex items-center justify-center py-12">
        <LoadingSpinner :text="$t('common.loading')" />
      </div>
      <PackageList
        v-else-if="data?.length"
        :view-mode="viewMode"
        :results="data"
        heading-level="h2"
        selectable
      />
      <p v-else class="text-fg-muted text-sm">
        {{ $t('filters.table.no_packages') }}
      </p>
    </div>
  </section>
</template>
