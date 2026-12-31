<script setup lang="ts">
import { LinkBase, TagStatic } from '#components'

const props = defineProps<{
  packageName: string
  isBinary?: boolean
  version?: string
}>()

const { data: analysis, status } = usePackageAnalysis(
  () => props.packageName,
  () => props.version,
)

const isLoading = computed(() => status.value !== 'error' && !analysis.value)

// ESM support
const hasEsm = computed(() => {
  if (!analysis.value) return false
  return analysis.value.moduleFormat === 'esm' || analysis.value.moduleFormat === 'dual'
})

// CJS support (only show badge if present, omit if missing)
const hasCjs = computed(() => {
  if (!analysis.value) return false
  return analysis.value.moduleFormat === 'cjs' || analysis.value.moduleFormat === 'dual'
})

const isWasm = computed(() => {
  if (!analysis.value) return false
  return analysis.value.moduleFormat === 'wasm'
})

// Types support
const hasTypes = computed(() => {
  if (!analysis.value) return false
  return analysis.value.types?.kind === 'included' || analysis.value.types?.kind === '@types'
})

const typesTooltip = computed(() => {
  if (!analysis.value) return ''
  switch (analysis.value.types?.kind) {
    case 'included':
      return $t('package.metrics.types_included')
    case '@types':
      return $t('package.metrics.types_available', { package: analysis.value.types.packageName })
    default:
      return $t('package.metrics.no_types')
  }
})

const typesPackageName = computed(() =>
  analysis.value?.types?.kind === '@types' ? analysis.value.types.packageName : undefined,
)

const originalPackageName = computed(() =>
  analysis.value?.package === props.packageName ? analysis.value.originalPackageName : undefined,
)
</script>

<template>
  <ul class="flex flex-wrap items-center gap-1.5 list-none m-0 p-0">
    <!-- TypeScript types badge -->
    <li v-if="!props.isBinary" class="contents">
      <TooltipApp :text="typesTooltip" strategy="fixed">
        <LinkBase
          v-if="typesPackageName"
          variant="button-secondary"
          size="sm"
          :to="packageRoute(typesPackageName)"
          classicon="i-lucide:check"
        >
          {{ $t('package.metrics.types_label') }}
        </LinkBase>
        <TagStatic
          v-else
          :variant="hasTypes && !isLoading ? 'default' : 'ghost'"
          :tabindex="0"
          :classicon="
            isLoading ? 'i-svg-spinners:ring-resize ' : hasTypes ? 'i-lucide:check' : 'i-lucide:x'
          "
        >
          {{ $t('package.metrics.types_label') }}
        </TagStatic>
      </TooltipApp>
    </li>

    <li v-if="originalPackageName" class="contents">
      <LinkBase
        variant="button-secondary"
        size="sm"
        :to="packageRoute(originalPackageName)"
        classicon="i-lucide:package"
        class="max-w-full"
      >
        <span class="truncate">
          {{ $t('package.get_started.view_types', { package: originalPackageName }) }}
        </span>
      </LinkBase>
    </li>

    <template v-if="isWasm && !isLoading">
      <li class="contents">
        <TooltipApp :text="$t('package.metrics.wasm')" strategy="fixed">
          <TagStatic tabindex="0" variant="default">WASM</TagStatic>
        </TooltipApp>
      </li>
    </template>

    <template v-else>
      <!-- ESM badge (show with X if missing) -->
      <li class="contents">
        <TooltipApp
          :text="isLoading ? '' : hasEsm ? $t('package.metrics.esm') : $t('package.metrics.no_esm')"
          strategy="fixed"
        >
          <TagStatic
            tabindex="0"
            :variant="hasEsm && !isLoading ? 'default' : 'ghost'"
            :classicon="
              isLoading ? 'i-svg-spinners:ring-resize ' : hasEsm ? 'i-lucide:check' : 'i-lucide:x'
            "
          >
            ESM
          </TagStatic>
        </TooltipApp>
      </li>

      <!-- CJS badge -->
      <li v-if="isLoading || hasCjs" class="contents">
        <TooltipApp :text="isLoading ? '' : $t('package.metrics.cjs')" strategy="fixed">
          <TagStatic
            tabindex="0"
            :variant="isLoading ? 'ghost' : 'default'"
            :classicon="isLoading ? 'i-svg-spinners:ring-resize ' : 'i-lucide:check'"
          >
            CJS
          </TagStatic>
        </TooltipApp>
      </li>
    </template>
  </ul>
</template>
