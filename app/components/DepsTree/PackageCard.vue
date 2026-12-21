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

const { data: moduleReplacement } = useModuleReplacement(() =>
  props.node.status === 'non-registry' ? '' : props.node.name,
)

const severityLabels = useSeverityLabels()

/** Packages from the top-level dependency down to this one */
const path = computed(() => {
  const segments: DependencyTreeNode[] = []
  for (let node: DependencyTreeNode | null = props.node; node?.parent; node = node.parent) {
    segments.push(node)
  }
  return segments.toReversed()
})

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
    <header class="flex items-start justify-between gap-2">
      <h2 class="font-mono font-medium min-w-0 break-words" dir="ltr">
        <span v-if="node.status === 'non-registry'">{{ node.name }}</span>
        <LinkBase v-else :to="packageRoute(node.name, node.version)">
          {{ node.version ? `${node.name}@${node.version}` : node.name }}
        </LinkBase>
      </h2>
      <ButtonBase
        size="md"
        class="shrink-0 -m-1"
        classicon="i-lucide:x"
        :aria-label="$t('common.close')"
        @click="emit('close')"
      />
    </header>

    <nav v-if="path.length > 1" :aria-label="$t('deps_tree.card.path')">
      <ol class="list-none m-0 p-0 flex flex-wrap items-center gap-x-1 font-mono text-xs" dir="ltr">
        <li v-for="segment in path" :key="segment.id" class="flex items-center gap-1 min-w-0">
          <span v-if="segment.status === 'non-registry'" class="text-fg-muted break-all">
            {{ segment.name }}
          </span>
          <LinkBase
            v-else
            class="break-all"
            :to="packageRoute(segment.name, segment.version)"
            :aria-current="segment === node ? 'location' : undefined"
          >
            {{ segment.version ? `${segment.name}@${segment.version}` : segment.name }}
          </LinkBase>
          <span
            v-if="segment !== node"
            class="i-lucide:chevron-right shrink-0 text-fg-subtle"
            aria-hidden="true"
          />
        </li>
      </ol>
    </nav>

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
