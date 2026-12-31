<script setup lang="ts">
import type { PackageJsonDependency } from '~/utils/parse-package-json-deps'
import { useRouteQuery } from '@vueuse/router'

definePageMeta({
  name: 'tools-deps-stats',
})

const { t } = useI18n()

const { fileName, parseError, dependencies, hasParsedFile, parse, clear, defaultDependency } =
  useDepsStatsPackage()

const selectedName = useRouteQuery<string>('pkg', '', { mode: 'replace' })

const selectedDependency = computed(
  () => dependencies.value.find(dep => dep.name === selectedName.value) ?? null,
)

if (!selectedDependency.value) {
  selectedName.value = defaultDependency.value?.name ?? ''
}

function handleParsed(file: File, text: string) {
  const fallback = parse(file, text)
  if (!selectedDependency.value) {
    selectedName.value = fallback?.name ?? ''
  }
}

function handleClear() {
  clear()
  selectedName.value = ''
}

function selectDependency(dep: PackageJsonDependency) {
  selectedName.value = dep.name
}

useSeoMeta({
  title: () => t('deps_stats.meta_title'),
  ogTitle: () => t('deps_stats.meta_title'),
  description: () => t('deps_stats.meta_description'),
  ogDescription: () => t('deps_stats.meta_description'),
})

defineOgImage(
  'Page.takumi',
  {
    title: () => t('deps_stats.title'),
    description: () => t('deps_stats.meta_description'),
  },
  { alt: () => t('deps_stats.title') },
)
</script>

<template>
  <main class="container w-full pt-6">
    <ToolsHeader :title="$t('deps_stats.title')" />

    <DepsStatsPackageJsonUpload
      class="mt-4"
      :file-name="fileName"
      :error="parseError"
      @parsed="handleParsed"
      @clear="handleClear"
    />

    <section v-if="hasParsedFile" class="flex-1 min-h-0 flex flex-col mt-4">
      <div
        class="flex-1 min-h-[28rem] lg:min-h-[36rem] grid grid-cols-1 lg:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)] gap-4"
      >
        <DepsStatsDependencyList
          class="max-lg:max-h-80 [@media(min-height:600px)_and_(min-width:1023px)]:h-[calc(100vh-15rem)]"
          :dependencies="dependencies"
          :selected-name="selectedName"
          @select="selectDependency"
        />
        <DepsStatsDependencyStats
          :dependency="selectedDependency"
          class="[@media(min-height:600px)_and_(min-width:1023px)]:h-[calc(100vh-15rem)]"
        />
      </div>
    </section>
  </main>
</template>
