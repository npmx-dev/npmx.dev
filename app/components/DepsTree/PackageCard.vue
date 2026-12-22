<script setup lang="ts">
import type { DependencyTreeNode } from '~/utils/dependency-tree'
import { SEVERITY_COLORS } from '#shared/utils/severity'

const props = defineProps<{
  node: DependencyTreeNode
}>()

const emit = defineEmits<{
  close: []
  /** Go to the node that shows the dependencies of this repeated package */
  expand: []
}>()

const { t } = useI18n()
const bytesFormatter = useBytesFormatter()

const registryName = computed(() => (props.node.status === 'non-registry' ? '' : props.node.name))

const { data: moduleReplacement } = useModuleReplacement(registryName)
const { data: rawDescription, status: descriptionStatus } = usePackageDescription(registryName)
const description = useMarkdown(() => ({ text: rawDescription.value ?? '', plain: true }))

const severityLabels = useSeverityLabels()

/** Packages from the top-level dependency down to this one */
const path = computed(() => {
  const segments: DependencyTreeNode[] = []
  for (let node: DependencyTreeNode | null = props.node; node?.parent; node = node.parent) {
    segments.push(node)
  }
  return segments.toReversed().map(({ name, version, status }) => ({
    name,
    version,
    nonRegistry: status === 'non-registry',
  }))
})

const label = computed(() =>
  props.node.version ? `${props.node.name}@${props.node.version}` : props.node.name,
)

const statusText = computed(() => {
  switch (props.node.status) {
    case 'pending':
      return t('common.loading')
    case 'failed':
      return t('deps_tree.card.failed')
    case 'non-registry':
      return t('deps_stats.dependencies.non_registry')
    default:
      return null
  }
})
</script>

<template>
  <div
    class="bg-bg-subtle border rounded-2xl shadow-lg p-3 flex flex-col gap-3 text-sm"
    :class="node.vulnerabilities.length > 0 ? 'border-red-500' : 'border-border'"
  >
    <header class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-2 min-w-0" dir="ltr">
        <DependencyPathPopup
          v-if="path.length > 1"
          class="shrink-0"
          :path="path"
          :flagged="node.vulnerabilities.length > 0 || !!node.deprecated"
        />
        <h2 class="font-mono text-sm font-medium truncate min-w-0" :title="label">
          <span v-if="node.status === 'non-registry'">{{ label }}</span>
          <NuxtLink
            v-else
            :to="packageRoute(node.name, node.version)"
            prefetch-on="interaction"
            class="hover:underline"
          >
            {{ label }}
          </NuxtLink>
        </h2>
      </div>
      <ButtonBase
        size="md"
        class="shrink-0 -m-1"
        classicon="i-lucide:x"
        :aria-label="$t('common.close')"
        @click="emit('close')"
      />
    </header>

    <p v-if="description" class="text-fg-muted line-clamp-2 break-words">
      <span v-html="description" />
    </p>
    <SkeletonInline
      v-else-if="registryName && (descriptionStatus === 'idle' || descriptionStatus === 'pending')"
      class="h-5 w-3/4 shrink-0"
      aria-hidden="true"
    />

    <p v-if="statusText" class="text-fg-muted">{{ statusText }}</p>

    <dl v-if="node.range || node.size" class="flex flex-wrap gap-x-4 gap-y-1 text-xs">
      <div v-if="node.range" class="flex gap-1">
        <dt class="text-fg-subtle">{{ $t('deps_stats.stats.declared_range') }}</dt>
        <dd class="font-mono" dir="ltr">{{ node.range }}</dd>
      </div>
      <div v-if="node.size" class="flex gap-1">
        <dt class="text-fg-subtle">{{ $t('deps_tree.card.unpacked_size') }}</dt>
        <dd class="font-mono">{{ bytesFormatter.format(node.size) }}</dd>
      </div>
    </dl>

    <div v-if="node.expandedId !== null" class="flex flex-col items-start gap-2">
      <p class="text-fg-muted">{{ $t('deps_tree.card.repeated') }}</p>
      <ButtonBase classicon="i-lucide:arrow-up-right" @click="emit('expand')">
        {{ $t('deps_tree.card.show_dependencies') }}
      </ButtonBase>
    </div>

    <ul v-if="node.vulnerabilities.length > 0" class="list-none m-0 p-0 flex flex-col gap-3">
      <li v-for="vuln in node.vulnerabilities" :key="vuln.id">
        <div class="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span
            class="px-1.5 py-0.5 text-3xs rounded border"
            :class="SEVERITY_COLORS[vuln.severity]"
          >
            {{ severityLabels[vuln.severity] }}
          </span>
          <LinkBase :to="vuln.url">{{ vuln.id }}</LinkBase>
        </div>
        <p class="mt-1 break-words">{{ vuln.summary }}</p>
        <p v-if="vuln.fixedIn" class="mt-1 text-xs">
          <LinkBase :to="packageRoute(node.name, vuln.fixedIn)">
            {{ $t('package.vulnerabilities.fixed_in_title', { version: vuln.fixedIn }) }}
          </LinkBase>
        </p>
      </li>
    </ul>

    <p v-if="node.deprecated" class="text-fg-muted break-words">
      <strong class="text-red-700 dark:text-red-400">{{ $t('package.deprecated.label') }}</strong>
      {{ node.deprecated }}
    </p>

    <PackageReplacement
      v-if="moduleReplacement"
      :mapping="moduleReplacement.mapping"
      :replacement="moduleReplacement.replacement"
    />
  </div>
</template>
