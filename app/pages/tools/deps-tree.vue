<script setup lang="ts">
import { buildDependencyTree } from '~/utils/dependency-tree'

definePageMeta({
  name: 'tools-deps-tree',
})

const { t } = useI18n()

const { fileName, packageName, parseError, dependencies, hasParsedFile, parse, clear } =
  useDepsStatsPackage()

/** A package may be declared in several sections (e.g. dev and peer) but is installed once */
const uniqueDependencies = computed(() =>
  dependencies.value.filter(
    (dep, index, all) => all.findIndex(other => other.name === dep.name) === index,
  ),
)

// Start over with a fresh canvas when another file replaces the current one
const uploadCount = shallowRef(0)
watch(dependencies, () => uploadCount.value++)

const trees = useDependencyTrees(uniqueDependencies)

const nodes = computed(() =>
  buildDependencyTree(packageName.value ?? 'package.json', uniqueDependencies.value, trees.value),
)

const summary = computed(() => {
  const packages = new Set<string>()
  const vulnerable = new Set<string>()
  for (const node of nodes.value) {
    if (!node.parent || !node.version) continue
    const key = `${node.name}@${node.version}`
    packages.add(key)
    if (node.vulnerabilities.length > 0) vulnerable.add(key)
  }

  const results = [...trees.value.values()]
  return {
    total: uniqueDependencies.value.filter(dep => !dep.nonRegistry).length,
    analyzed: results.length,
    packages: packages.size,
    vulnerable: vulnerable.size,
    failed: results.filter(tree => tree === null).length,
    unchecked: results.reduce((sum, tree) => sum + (tree?.failedQueries ?? 0), 0),
  }
})
const isAnalyzing = computed(() => summary.value.analyzed < summary.value.total)

useSeoMeta({
  title: () => t('deps_tree.meta_title'),
  ogTitle: () => t('deps_tree.meta_title'),
  description: () => t('deps_tree.meta_description'),
  ogDescription: () => t('deps_tree.meta_description'),
})

defineOgImage(
  'Page.takumi',
  {
    title: () => t('deps_tree.title'),
    description: () => t('deps_tree.meta_description'),
  },
  { alt: () => t('deps_tree.title') },
)
</script>

<template>
  <main class="container w-full pt-6 pb-6">
    <ToolsHeader :title="$t('deps_tree.title')" />

    <DepsStatsPackageJsonUpload
      class="mt-4"
      :file-name="fileName"
      :error="parseError"
      @parsed="parse"
      @clear="clear"
    />

    <section v-if="hasParsedFile" class="mt-4">
      <p v-if="uniqueDependencies.length === 0" class="py-6 text-sm text-fg-subtle text-center">
        {{ $t('deps_stats.dependencies.empty') }}
      </p>
      <template v-else>
        <div class="flex flex-wrap gap-x-4 gap-y-1 mb-3 font-mono text-sm text-fg-muted">
          <span v-if="isAnalyzing">
            {{
              $t('deps_tree.summary.analyzing', {
                done: summary.analyzed,
                total: summary.total,
              })
            }}
          </span>
          <span>{{ $t('deps_tree.summary.packages', summary.packages) }}</span>
          <span
            v-if="!isAnalyzing || summary.vulnerable > 0"
            :class="{ 'text-red-700 dark:text-red-400': summary.vulnerable > 0 }"
          >
            {{ $t('deps_tree.summary.vulnerable', summary.vulnerable) }}
          </span>
          <span v-if="summary.failed > 0">
            {{ $t('deps_tree.summary.failed', summary.failed) }}
          </span>
          <span v-if="summary.unchecked > 0">
            {{ $t('package.vulnerabilities.packages_failed', summary.unchecked) }}
          </span>
        </div>
        <DepsTreeCanvas
          :key="uploadCount"
          :nodes="nodes"
          class="h-[calc(100vh-18rem)] min-h-[28rem]"
        />
      </template>
    </section>
  </main>
</template>
