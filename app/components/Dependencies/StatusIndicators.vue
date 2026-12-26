<script setup lang="ts">
import type { VulnerabilityTreeResult } from '#shared/types/dependency-analysis'
import type { PackageDependencyInsights } from '~/composables/usePackageDependencyInsights'
import { getVulnerableDepInfo, getDeprecatedDepInfo } from '~/utils/npm/problematic-dependencies'

const props = defineProps<{
  name: string
  packageName?: string
  dependencyKey?: string
  version?: string
  flags?: string[]
  insights?: PackageDependencyInsights
  deprecated?: boolean | string
  hasReplacement?: boolean
  vulnTree?: VulnerabilityTreeResult
  vulnScanFailed?: boolean
  isLoading?: boolean
}>()

const structuralMeta = computed<Record<string, { icon: string; text: string }>>(() => ({
  optional: { icon: 'i-lucide:circle-dashed', text: $t('package.dependencies.optional') },
  bundled: { icon: 'i-lucide:package', text: $t('package.dependencies.bundled') },
  dev: { icon: 'i-lucide:wrench', text: $t('package.dependencies.dev') },
  peer: { icon: 'i-lucide:blocks', text: $t('package.dependencies.peer') },
}))

const realPackageName = computed(() => props.packageName || props.name)
const dependencyKey = computed(() => props.dependencyKey || props.name)

const isAliased = computed(() => !!props.packageName && props.packageName !== props.name)

const isDataLoading = computed(() => {
  if (props.isLoading !== undefined) return props.isLoading
  if (props.insights) {
    return (
      unref(props.insights.vulnStatus) === 'pending' ||
      unref(props.insights.replacementStatus) === 'pending'
    )
  }
  return false
})

const healthStatusAlerts = computed(() => {
  if (!props.name) return []

  const alerts: Array<{
    key: string
    icon: string
    cssClass: string
    tooltipText: string
  }> = []

  const isVulnerable = props.insights
    ? !!unref(props.insights.vulnerableDeps)?.[dependencyKey.value]
    : !!getVulnerableDepInfo(realPackageName.value, props.vulnTree, props.version)

  if (isVulnerable) {
    alerts.push({
      key: 'vulnerable',
      icon: 'i-lucide:shield-alert',
      cssClass: 'text-red-600',
      tooltipText: $t('package.dependencies.vulnerable'),
    })
  } else if (!props.insights && props.vulnScanFailed) {
    alerts.push({
      key: 'vulnerability-scan-failed',
      icon: 'i-lucide:circle-alert',
      cssClass: 'text-amber-600 dark:text-amber-400',
      tooltipText: $t('package.vulnerabilities.scan_failed'),
    })
  }

  const isDeprecated = props.insights
    ? !!unref(props.insights.deprecatedDeps)?.[dependencyKey.value]
    : !!getDeprecatedDepInfo(realPackageName.value, props.vulnTree, props.deprecated, props.version)

  if (isDeprecated) {
    alerts.push({
      key: 'deprecated',
      icon: 'i-lucide:octagon-alert',
      cssClass: 'text-purple-700 dark:text-purple-500',
      tooltipText: $t('package.deprecated.label'),
    })
  }

  if (props.insights && unref(props.insights.unsupportedDeps)?.has(dependencyKey.value)) {
    alerts.push({
      key: 'unsupported',
      icon: 'i-lucide:circle-alert',
      cssClass: 'text-fg-subtle',
      tooltipText: $t('package.vulnerabilities.scan_failed'),
    })
  }

  const replacementAvailable = props.insights
    ? !!unref(props.insights.replacementDeps)?.[dependencyKey.value]
    : !!props.hasReplacement

  if (replacementAvailable) {
    alerts.push({
      key: 'replacement',
      icon: 'i-lucide:lightbulb',
      cssClass: 'text-amber-700 dark:text-amber-500',
      tooltipText: $t('package.dependencies.has_replacement'),
    })
  }

  return alerts
})
</script>

<template>
  <div class="inline-flex shrink-0 z-10">
    <TooltipApp
      v-if="isAliased"
      :text="$t('package.dependencies.aliased_to', { name: realPackageName })"
      class="items-center shrink-0"
    >
      <button
        type="button"
        class="inline-flex items-center justify-center px-1.5 py-3 -my-3 cursor-help border-0 bg-transparent appearance-none"
        :aria-label="$t('package.dependencies.aliased_to', { name: realPackageName })"
      >
        <span class="i-lucide:arrow-right-left w-3.5 h-3.5 text-fg-subtle" aria-hidden="true" />
      </button>
    </TooltipApp>

    <template v-for="attribute in flags" :key="attribute">
      <TooltipApp
        v-if="structuralMeta[attribute]"
        :text="structuralMeta[attribute].text"
        class="items-center shrink-0"
      >
        <button
          type="button"
          class="inline-flex items-center justify-center px-1.5 py-3 -my-3 cursor-help border-0 bg-transparent appearance-none"
          :aria-label="structuralMeta[attribute].text"
        >
          <span
            :class="structuralMeta[attribute].icon"
            class="w-3.5 h-3.5 text-fg-subtle"
            aria-hidden="true"
          />
        </button>
      </TooltipApp>
    </template>

    <TooltipApp v-if="isDataLoading" :text="$t('common.loading')" class="items-center shrink-0">
      <button
        type="button"
        class="inline-flex items-center justify-center px-1.5 py-3 -my-3 cursor-help border-0 bg-transparent appearance-none"
        :aria-label="$t('common.loading')"
      >
        <span class="i-svg-spinners:ring-resize w-3.5 h-3.5 text-fg-subtle" aria-hidden="true" />
      </button>
    </TooltipApp>

    <TooltipApp
      v-for="alert in healthStatusAlerts"
      :key="alert.key"
      :text="alert.tooltipText"
      class="items-center shrink-0"
    >
      <button
        type="button"
        class="inline-flex items-center justify-center px-1.5 py-3 -my-3 cursor-help border-0 bg-transparent appearance-none"
        :aria-label="alert.tooltipText"
      >
        <span :class="[alert.icon, alert.cssClass]" class="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </TooltipApp>
  </div>
</template>
