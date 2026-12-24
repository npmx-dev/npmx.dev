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

const publishers = shallowRef<TrustedPublisher[]>([])
const isLoading = shallowRef(false)
const isAuthenticating = shallowRef(false)
const authRequired = shallowRef(false)
const error = shallowRef<string | null>(null)

const showForm = shallowRef(false)
const provider = shallowRef<Provider>('github')
const repository = shallowRef('')
const githubFile = shallowRef('')
const githubEnvironment = shallowRef('')
const gitlabProject = shallowRef('')
const gitlabFile = shallowRef('')
const gitlabEnvironment = shallowRef('')
const circleciOrgId = shallowRef('')
const circleciProjectId = shallowRef('')
const circleciPipelineDefinitionId = shallowRef('')
const circleciVcsOrigin = shallowRef('')
const circleciContextIds = shallowRef('')
const allowPublish = shallowRef(false)
const allowStagePublish = shallowRef(true)
const isSubmitting = shallowRef(false)
const submitError = shallowRef<string | null>(null)

const providerItems = computed(() => [
  { label: t('package.trusted_publishing.providers.github'), value: 'github' },
  { label: t('package.trusted_publishing.providers.gitlab'), value: 'gitlab' },
  { label: t('package.trusted_publishing.providers.circleci'), value: 'circleci' },
])

const canSubmit = computed(() => {
  if (!allowPublish.value && !allowStagePublish.value) return false
  if (provider.value === 'github') {
    return !!(repository.value.trim() && githubFile.value.trim())
  }
  if (provider.value === 'gitlab') {
    return !!(gitlabProject.value.trim() && gitlabFile.value.trim())
  }
  return !!(
    circleciOrgId.value.trim() &&
    circleciProjectId.value.trim() &&
    circleciPipelineDefinitionId.value.trim() &&
    circleciVcsOrigin.value.trim()
  )
})

function providerLabel(publisher: TrustedPublisher): string {
  if (publisher.type === 'unknown') return publisher.rawType
  return t(`package.trusted_publishing.providers.${publisher.type}`)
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
  provider.value = 'github'
  repository.value = ''
  githubFile.value = ''
  githubEnvironment.value = ''
  gitlabProject.value = ''
  gitlabFile.value = ''
  gitlabEnvironment.value = ''
  circleciOrgId.value = ''
  circleciProjectId.value = ''
  circleciPipelineDefinitionId.value = ''
  circleciVcsOrigin.value = ''
  circleciContextIds.value = ''
  allowPublish.value = false
  allowStagePublish.value = true
}

function buildOperation(): NewOperation {
  const pkg = props.packageName
  const permissionParams = {
    allowPublish: String(allowPublish.value),
    allowStagePublish: String(allowStagePublish.value),
  }
  const permissionFlags = [
    ...(allowPublish.value ? ['--allow-publish'] : []),
    ...(allowStagePublish.value ? ['--allow-stage-publish'] : []),
  ]

  if (provider.value === 'github') {
    const repo = repository.value.trim()
    const file = githubFile.value.trim()
    const environment = githubEnvironment.value.trim()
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

  if (provider.value === 'gitlab') {
    const project = gitlabProject.value.trim()
    const file = gitlabFile.value.trim()
    const environment = gitlabEnvironment.value.trim()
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

  const orgId = circleciOrgId.value.trim()
  const projectId = circleciProjectId.value.trim()
  const pipelineDefinitionId = circleciPipelineDefinitionId.value.trim()
  const vcsOrigin = circleciVcsOrigin.value.trim()
  const contextIds = circleciContextIds.value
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
  submitError.value = null
  showForm.value = false
}

async function handleSubmit() {
  if (!canSubmit.value) return

  isSubmitting.value = true
  submitError.value = null
  try {
    const operation = await addOperation(buildOperation())
    if (!operation) {
      submitError.value = t('package.trusted_publishing.submit_error')
      return
    }
    closeForm()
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
        <form class="space-y-2" @submit.prevent="handleSubmit">
          <SelectField
            :label="$t('package.trusted_publishing.provider_label')"
            id="trust-provider-select"
            v-model="provider"
            name="trust-provider"
            block
            size="sm"
            :items="providerItems"
          />

          <template v-if="provider === 'github'">
            <div>
              <label
                for="trust-github-repository"
                class="block mb-1 font-mono text-fg-subtle tracking-wide uppercase text-2xs"
              >
                {{ $t('package.trusted_publishing.repository_label') }}
              </label>
              <InputBase
                id="trust-github-repository"
                v-model="repository"
                type="text"
                name="trust-github-repository"
                :placeholder="$t('package.trusted_publishing.repository_placeholder')"
                size="sm"
                class="w-full"
              />
            </div>
            <div>
              <label
                for="trust-github-file"
                class="block mb-1 font-mono text-fg-subtle tracking-wide uppercase text-2xs"
              >
                {{ $t('package.trusted_publishing.workflow_file_label') }}
              </label>
              <InputBase
                id="trust-github-file"
                v-model="githubFile"
                type="text"
                name="trust-github-file"
                :placeholder="$t('package.trusted_publishing.workflow_file_placeholder')"
                size="sm"
                class="w-full"
              />
            </div>
            <div>
              <label
                for="trust-github-environment"
                class="block mb-1 font-mono text-fg-subtle tracking-wide uppercase text-2xs"
              >
                {{ $t('package.trusted_publishing.environment_label') }}
              </label>
              <InputBase
                id="trust-github-environment"
                v-model="githubEnvironment"
                type="text"
                name="trust-github-environment"
                :placeholder="$t('package.trusted_publishing.environment_placeholder')"
                size="sm"
                class="w-full"
              />
            </div>
          </template>

          <template v-else-if="provider === 'gitlab'">
            <div>
              <label
                for="trust-gitlab-project"
                class="block mb-1 font-mono text-fg-subtle tracking-wide uppercase text-2xs"
              >
                {{ $t('package.trusted_publishing.project_label') }}
              </label>
              <InputBase
                id="trust-gitlab-project"
                v-model="gitlabProject"
                type="text"
                name="trust-gitlab-project"
                :placeholder="$t('package.trusted_publishing.project_placeholder')"
                size="sm"
                class="w-full"
              />
            </div>
            <div>
              <label
                for="trust-gitlab-file"
                class="block mb-1 font-mono text-fg-subtle tracking-wide uppercase text-2xs"
              >
                {{ $t('package.trusted_publishing.ci_file_label') }}
              </label>
              <InputBase
                id="trust-gitlab-file"
                v-model="gitlabFile"
                type="text"
                name="trust-gitlab-file"
                :placeholder="$t('package.trusted_publishing.ci_file_placeholder')"
                size="sm"
                class="w-full"
              />
            </div>
            <div>
              <label
                for="trust-gitlab-environment"
                class="block mb-1 font-mono text-fg-subtle tracking-wide uppercase text-2xs"
              >
                {{ $t('package.trusted_publishing.environment_label') }}
              </label>
              <InputBase
                id="trust-gitlab-environment"
                v-model="gitlabEnvironment"
                type="text"
                name="trust-gitlab-environment"
                :placeholder="$t('package.trusted_publishing.environment_placeholder')"
                size="sm"
                class="w-full"
              />
            </div>
          </template>

          <template v-else>
            <div>
              <label
                for="trust-circleci-org-id"
                class="block mb-1 font-mono text-fg-subtle tracking-wide uppercase text-2xs"
              >
                {{ $t('package.trusted_publishing.org_id_label') }}
              </label>
              <InputBase
                id="trust-circleci-org-id"
                v-model="circleciOrgId"
                type="text"
                name="trust-circleci-org-id"
                size="sm"
                class="w-full"
              />
            </div>
            <div>
              <label
                for="trust-circleci-project-id"
                class="block mb-1 font-mono text-fg-subtle tracking-wide uppercase text-2xs"
              >
                {{ $t('package.trusted_publishing.project_id_label') }}
              </label>
              <InputBase
                id="trust-circleci-project-id"
                v-model="circleciProjectId"
                type="text"
                name="trust-circleci-project-id"
                size="sm"
                class="w-full"
              />
            </div>
            <div>
              <label
                for="trust-circleci-pipeline-definition-id"
                class="block mb-1 font-mono text-fg-subtle tracking-wide uppercase text-2xs"
              >
                {{ $t('package.trusted_publishing.pipeline_definition_id_label') }}
              </label>
              <InputBase
                id="trust-circleci-pipeline-definition-id"
                v-model="circleciPipelineDefinitionId"
                type="text"
                name="trust-circleci-pipeline-definition-id"
                size="sm"
                class="w-full"
              />
            </div>
            <div>
              <label
                for="trust-circleci-vcs-origin"
                class="block mb-1 font-mono text-fg-subtle tracking-wide uppercase text-2xs"
              >
                {{ $t('package.trusted_publishing.vcs_origin_label') }}
              </label>
              <InputBase
                id="trust-circleci-vcs-origin"
                v-model="circleciVcsOrigin"
                type="text"
                name="trust-circleci-vcs-origin"
                :placeholder="$t('package.trusted_publishing.vcs_origin_placeholder')"
                size="sm"
                class="w-full"
              />
            </div>
            <div>
              <label
                for="trust-circleci-context-ids"
                class="block mb-1 font-mono text-fg-subtle tracking-wide uppercase text-2xs"
              >
                {{ $t('package.trusted_publishing.context_ids_label') }}
              </label>
              <InputBase
                id="trust-circleci-context-ids"
                v-model="circleciContextIds"
                type="text"
                name="trust-circleci-context-ids"
                :placeholder="$t('package.trusted_publishing.context_ids_placeholder')"
                size="sm"
                class="w-full"
              />
            </div>
          </template>

          <div class="space-y-1">
            <span class="block font-mono text-fg-subtle tracking-wide uppercase text-2xs">
              {{ $t('package.trusted_publishing.permissions_label') }}
            </span>
            <SettingsToggle
              :label="$t('package.trusted_publishing.allow_publish')"
              v-model="allowPublish"
            />
            <SettingsToggle
              :label="$t('package.trusted_publishing.allow_stage_publish')"
              v-model="allowStagePublish"
            />
            <p
              v-if="!allowPublish && !allowStagePublish"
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
              class="p-1.5 text-fg-subtle hover:text-fg transition-colors duration-200 rounded focus-visible:outline-accent/70"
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
