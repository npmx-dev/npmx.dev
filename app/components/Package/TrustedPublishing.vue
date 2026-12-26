<script setup lang="ts">
import type { TrustedPublisher } from '#cli/types'
import type { NewOperation } from '~/composables/useConnector'

const props = defineProps<{
  packageName: string
}>()

const { t } = useI18n()
const { isConnected, lastExecutionTime, addOperation, listPackageTrustedPublishers } =
  useConnector()

type Provider = 'github' | 'gitlab' | 'circleci'

interface TrustFormState {
  provider: Provider
  repository: string
  githubFile: string
  githubEnvironment: string
  gitlabProject: string
  gitlabFile: string
  gitlabEnvironment: string
  circleciOrgId: string
  circleciProjectId: string
  circleciPipelineDefinitionId: string
  circleciVcsOrigin: string
  circleciContextIds: string
  allowPublish: boolean
  allowStagePublish: boolean
}

function createInitialForm(): TrustFormState {
  return {
    provider: 'github',
    repository: '',
    githubFile: '',
    githubEnvironment: '',
    gitlabProject: '',
    gitlabFile: '',
    gitlabEnvironment: '',
    circleciOrgId: '',
    circleciProjectId: '',
    circleciPipelineDefinitionId: '',
    circleciVcsOrigin: '',
    circleciContextIds: '',
    allowPublish: false,
    allowStagePublish: true,
  }
}

const publishers = shallowRef<TrustedPublisher[]>([])
const isLoading = shallowRef(false)
const isAuthenticating = shallowRef(false)
const authRequired = shallowRef(false)
const error = shallowRef<string | null>(null)

const showForm = shallowRef(false)
const form = reactive(createInitialForm())
const isSubmitting = shallowRef(false)
const submitError = shallowRef<string | null>(null)

const providerItems = computed(() => [
  { label: t('package.trusted_publishing.providers.github'), value: 'github' },
  { label: t('package.trusted_publishing.providers.gitlab'), value: 'gitlab' },
  { label: t('package.trusted_publishing.providers.circleci'), value: 'circleci' },
])

const canSubmit = computed(() => {
  if (!form.allowPublish && !form.allowStagePublish) return false
  if (form.provider === 'github') {
    return !!(form.repository.trim() && form.githubFile.trim())
  }
  if (form.provider === 'gitlab') {
    return !!(form.gitlabProject.trim() && form.gitlabFile.trim())
  }
  return !!(
    form.circleciOrgId.trim() &&
    form.circleciProjectId.trim() &&
    form.circleciPipelineDefinitionId.trim() &&
    form.circleciVcsOrigin.trim()
  )
})

function providerLabel(publisher: TrustedPublisher): string {
  switch (publisher.type) {
    case 'github':
      return t('package.trusted_publishing.providers.github')
    case 'gitlab':
      return t('package.trusted_publishing.providers.gitlab')
    case 'circleci':
      return t('package.trusted_publishing.providers.circleci')
    case 'unknown':
      return publisher.rawType
  }
}

function permissionLabel(permission: string): string {
  if (permission === 'createPackage') return t('package.trusted_publishing.permissions.publish')
  if (permission === 'createStagedPackage') {
    return t('package.trusted_publishing.permissions.stage_publish')
  }
  return permission
}

function describePublisher(publisher: TrustedPublisher): string {
  switch (publisher.type) {
    case 'github':
      return `${publisher.repository} · ${publisher.file}${publisher.environment ? ` (${publisher.environment})` : ''}`
    case 'gitlab':
      return `${publisher.project} · ${publisher.file}${publisher.environment ? ` (${publisher.environment})` : ''}`
    case 'circleci':
      return `${publisher.vcsOrigin} · ${publisher.orgId.slice(0, 8)}/${publisher.projectId.slice(0, 8)}/${publisher.pipelineDefinitionId.slice(0, 8)}`
    case 'unknown':
      return publisher.rawType
  }
}

async function loadPublishers({ interactive = false } = {}) {
  if (!isConnected.value) return

  if (interactive) isAuthenticating.value = true
  else isLoading.value = true
  error.value = null

  try {
    const result = await listPackageTrustedPublishers(
      props.packageName,
      interactive ? { interactive: true } : undefined,
    )
    if (result.authRequired) {
      authRequired.value = true
      publishers.value = []
      error.value = null
    } else if (result.error) {
      authRequired.value = false
      error.value = result.error
    } else {
      authRequired.value = false
      publishers.value = result.publishers
    }
  } finally {
    isLoading.value = false
    isAuthenticating.value = false
  }
}

function handleRevoke(publisher: TrustedPublisher) {
  const description = describePublisher(publisher)
  const operation: NewOperation = {
    type: 'trust:revoke',
    params: {
      pkg: props.packageName,
      id: publisher.id,
    },
    description: `Revoke trusted publisher ${description} for ${props.packageName}`,
    command: `npm trust revoke ${props.packageName} --id ${publisher.id}`,
  }
  return addOperation(operation)
}

function resetForm() {
  submitError.value = null
  Object.assign(form, createInitialForm())
}

function buildOperation(): NewOperation {
  const pkg = props.packageName
  const permissionParams = {
    allowPublish: String(form.allowPublish),
    allowStagePublish: String(form.allowStagePublish),
  }
  const permissionFlags = [
    ...(form.allowPublish ? ['--allow-publish'] : []),
    ...(form.allowStagePublish ? ['--allow-stage-publish'] : []),
  ]

  if (form.provider === 'github') {
    const repo = form.repository.trim()
    const file = form.githubFile.trim()
    const environment = form.githubEnvironment.trim()
    const params: Record<string, string> = {
      pkg,
      repository: repo,
      file,
      ...permissionParams,
      ...(environment ? { environment } : {}),
    }
    const command = [
      'npm',
      'trust',
      'github',
      pkg,
      '--file',
      file,
      '--repo',
      repo,
      ...(environment ? ['--env', environment] : []),
      ...permissionFlags,
      '--yes',
    ].join(' ')
    return {
      type: 'trust:github',
      params,
      description: `Add GitHub trusted publisher ${repo} (${file}) for ${pkg}`,
      command,
    }
  }

  if (form.provider === 'gitlab') {
    const project = form.gitlabProject.trim()
    const file = form.gitlabFile.trim()
    const environment = form.gitlabEnvironment.trim()
    const params: Record<string, string> = {
      pkg,
      project,
      file,
      ...permissionParams,
      ...(environment ? { environment } : {}),
    }
    const command = [
      'npm',
      'trust',
      'gitlab',
      pkg,
      '--file',
      file,
      '--project',
      project,
      ...(environment ? ['--env', environment] : []),
      ...permissionFlags,
      '--yes',
    ].join(' ')
    return {
      type: 'trust:gitlab',
      params,
      description: `Add GitLab trusted publisher ${project} (${file}) for ${pkg}`,
      command,
    }
  }

  const orgId = form.circleciOrgId.trim()
  const projectId = form.circleciProjectId.trim()
  const pipelineDefinitionId = form.circleciPipelineDefinitionId.trim()
  const vcsOrigin = form.circleciVcsOrigin.trim()
  const contextIds = form.circleciContextIds
    .split(/[\s,]+/)
    .map(id => id.trim())
    .filter(Boolean)
  const params: Record<string, string> = {
    pkg,
    orgId,
    projectId,
    pipelineDefinitionId,
    vcsOrigin,
    ...permissionParams,
    ...(contextIds.length ? { contextIds: contextIds.join(',') } : {}),
  }
  const command = [
    'npm',
    'trust',
    'circleci',
    pkg,
    '--org-id',
    orgId,
    '--project-id',
    projectId,
    '--pipeline-definition-id',
    pipelineDefinitionId,
    '--vcs-origin',
    vcsOrigin,
    ...contextIds.flatMap(id => ['--context-id', id]),
    ...permissionFlags,
    '--yes',
  ].join(' ')
  return {
    type: 'trust:circleci',
    params,
    description: `Add CircleCI trusted publisher ${vcsOrigin} for ${pkg}`,
    command,
  }
}

function openForm() {
  submitError.value = null
  showForm.value = true
}

function closeForm() {
  if (isSubmitting.value) return
  submitError.value = null
  showForm.value = false
}

async function handleSubmit() {
  if (!canSubmit.value || isSubmitting.value) return

  isSubmitting.value = true
  submitError.value = null
  try {
    const operation = await addOperation(buildOperation())
    if (!operation) {
      submitError.value = t('package.trusted_publishing.submit_error')
      return
    }
    showForm.value = false
    resetForm()
  } finally {
    isSubmitting.value = false
  }
}

watch(
  [isConnected, () => props.packageName, lastExecutionTime],
  ([connected]) => {
    if (connected) loadPublishers()
  },
  { immediate: true },
)
</script>

<template>
  <section v-if="isConnected" aria-labelledby="trusted-publishing-heading">
    <div class="flex items-center justify-between mb-3">
      <h2 id="trusted-publishing-heading" class="text-xs text-fg-subtle uppercase tracking-wider">
        {{ $t('package.trusted_publishing.title') }}
      </h2>
      <button
        type="button"
        class="p-1 text-fg-muted hover:text-fg transition-colors duration-200 rounded focus-visible:outline-accent/70"
        :aria-label="$t('package.trusted_publishing.refresh')"
        :disabled="isLoading || isAuthenticating"
        @click="loadPublishers()"
      >
        <span
          class="i-lucide:refresh-ccw w-3.5 h-3.5"
          :class="{ 'motion-safe:animate-spin': isLoading }"
          aria-hidden="true"
        />
      </button>
    </div>

    <div
      v-if="isAuthenticating"
      class="flex items-center gap-2 py-2 text-xs text-fg-subtle"
      role="status"
    >
      <span class="i-svg-spinners:ring-resize w-4 h-4" aria-hidden="true" />
      <span>{{ $t('package.trusted_publishing.authenticating') }}</span>
    </div>

    <div v-else-if="authRequired" class="space-y-2 mb-3">
      <p class="text-xs text-fg-muted m-0" role="alert">
        {{ $t('package.trusted_publishing.auth_required') }}
      </p>
      <ButtonBase
        type="button"
        size="sm"
        :disabled="isAuthenticating"
        @click="loadPublishers({ interactive: true })"
      >
        {{ $t('package.trusted_publishing.authenticate_button') }}
      </ButtonBase>
    </div>

    <template v-else>
      <div v-if="isLoading && publishers.length === 0" class="py-4 text-center">
        <span
          class="i-svg-spinners:ring-resize w-4 h-4 text-fg-muted animate-spin mx-auto"
          aria-hidden="true"
        />
      </div>

      <div v-else-if="error" class="text-xs text-red-400 mb-2" role="alert">
        {{ error }}
      </div>

      <ul
        v-if="publishers.length > 0"
        class="space-y-1 mb-3"
        :aria-label="$t('package.trusted_publishing.list_label')"
      >
        <li
          v-for="publisher in publishers"
          :key="publisher.id"
          class="flex items-center justify-between gap-2 py-1"
        >
          <div class="flex flex-col gap-1 min-w-0">
            <div class="flex items-center gap-2 min-w-0">
              <span
                class="px-1 py-0.5 font-mono text-xs uppercase rounded shrink-0 bg-bg-muted text-fg-muted"
              >
                {{ providerLabel(publisher) }}
              </span>
              <span class="font-mono text-xs text-fg-muted truncate">
                {{ describePublisher(publisher) }}
              </span>
            </div>
            <div v-if="publisher.permissions.length > 0" class="flex flex-wrap gap-1">
              <span
                v-for="permission in publisher.permissions"
                :key="permission"
                class="px-1 py-0.5 font-mono text-xs rounded shrink-0 bg-green-500/20 text-green-400"
              >
                {{ permissionLabel(permission) }}
              </span>
            </div>
          </div>
          <button
            type="button"
            class="p-1 text-fg-subtle hover:text-red-400 transition-colors duration-200 shrink-0 rounded focus-visible:outline-accent/70"
            :aria-label="
              $t('package.trusted_publishing.revoke', {
                name: describePublisher(publisher),
              })
            "
            @click="handleRevoke(publisher)"
          >
            <span class="i-lucide:x w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </li>
      </ul>

      <p v-else-if="!isLoading && !error" class="text-xs text-fg-subtle mb-3">
        {{ $t('package.trusted_publishing.no_publishers') }}
      </p>

      <div v-if="showForm">
        <form
          class="space-y-2"
          :inert="isSubmitting"
          :aria-busy="isSubmitting"
          @submit.prevent="handleSubmit"
        >
          <SelectField
            :label="$t('package.trusted_publishing.provider_label')"
            id="trust-provider-select"
            v-model="form.provider"
            name="trust-provider"
            block
            size="sm"
            :items="providerItems"
          />

          <template v-if="form.provider === 'github'">
            <FormBase
              id="trust-github-repository"
              v-model="form.repository"
              :label="$t('package.trusted_publishing.repository_label')"
              :placeholder="$t('package.trusted_publishing.repository_placeholder')"
            />
            <FormBase
              id="trust-github-file"
              v-model="form.githubFile"
              :label="$t('package.trusted_publishing.workflow_file_label')"
              :placeholder="$t('package.trusted_publishing.workflow_file_placeholder')"
            />
            <FormBase
              id="trust-github-environment"
              v-model="form.githubEnvironment"
              :label="$t('package.trusted_publishing.environment_label')"
              :placeholder="$t('package.trusted_publishing.environment_placeholder')"
            />
          </template>

          <template v-else-if="form.provider === 'gitlab'">
            <FormBase
              id="trust-gitlab-project"
              v-model="form.gitlabProject"
              :label="$t('package.trusted_publishing.project_label')"
              :placeholder="$t('package.trusted_publishing.project_placeholder')"
            />
            <FormBase
              id="trust-gitlab-file"
              v-model="form.gitlabFile"
              :label="$t('package.trusted_publishing.ci_file_label')"
              :placeholder="$t('package.trusted_publishing.ci_file_placeholder')"
            />
            <FormBase
              id="trust-gitlab-environment"
              v-model="form.gitlabEnvironment"
              :label="$t('package.trusted_publishing.environment_label')"
              :placeholder="$t('package.trusted_publishing.environment_placeholder')"
            />
          </template>

          <template v-else>
            <FormBase
              id="trust-circleci-org-id"
              v-model="form.circleciOrgId"
              :label="$t('package.trusted_publishing.org_id_label')"
            />
            <FormBase
              id="trust-circleci-project-id"
              v-model="form.circleciProjectId"
              :label="$t('package.trusted_publishing.project_id_label')"
            />
            <FormBase
              id="trust-circleci-pipeline-definition-id"
              v-model="form.circleciPipelineDefinitionId"
              :label="$t('package.trusted_publishing.pipeline_definition_id_label')"
            />
            <FormBase
              id="trust-circleci-vcs-origin"
              v-model="form.circleciVcsOrigin"
              :label="$t('package.trusted_publishing.vcs_origin_label')"
              :placeholder="$t('package.trusted_publishing.vcs_origin_placeholder')"
            />
            <FormBase
              id="trust-circleci-context-ids"
              v-model="form.circleciContextIds"
              :label="$t('package.trusted_publishing.context_ids_label')"
              :placeholder="$t('package.trusted_publishing.context_ids_placeholder')"
            />
          </template>

          <div class="space-y-1">
            <span class="block font-mono text-fg-subtle tracking-wide uppercase text-2xs">
              {{ $t('package.trusted_publishing.permissions_label') }}
            </span>
            <SettingsToggle
              :label="$t('package.trusted_publishing.allow_publish')"
              v-model="form.allowPublish"
            />
            <SettingsToggle
              :label="$t('package.trusted_publishing.allow_stage_publish')"
              v-model="form.allowStagePublish"
            />
            <p
              v-if="!form.allowPublish && !form.allowStagePublish"
              class="text-xs text-red-400 m-0"
              role="alert"
            >
              {{ $t('package.trusted_publishing.no_permissions_error') }}
            </p>
          </div>

          <p v-if="submitError" class="text-xs text-red-400 m-0" role="alert">
            {{ submitError }}
          </p>

          <div class="flex items-center gap-2">
            <button
              type="submit"
              :disabled="!canSubmit || isSubmitting"
              class="px-3 py-2 font-mono text-xs text-bg bg-fg rounded transition-all duration-200 hover:bg-fg/90 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-accent/70"
            >
              {{
                isSubmitting
                  ? $t('package.trusted_publishing.submitting')
                  : $t('package.trusted_publishing.submit')
              }}
            </button>
            <button
              type="button"
              :disabled="isSubmitting"
              class="p-1.5 text-fg-subtle hover:text-fg transition-colors duration-200 rounded disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-accent/70"
              :aria-label="$t('package.trusted_publishing.cancel_add')"
              @click="closeForm"
            >
              <span class="i-lucide:x w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
      <button
        v-else
        type="button"
        class="w-full px-3 py-1.5 font-mono text-xs text-fg-muted bg-bg-subtle border border-border rounded transition-colors duration-200 hover:text-fg hover:border-border-hover focus-visible:outline-accent/70"
        @click="openForm"
      >
        {{ $t('package.trusted_publishing.add_publisher') }}
      </button>
    </template>
  </section>
</template>
