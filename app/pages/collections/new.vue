<script setup lang="ts">
import type { CollectionView } from '#shared/types/social'
import { accountIdentifier } from '#shared/utils/collections'
import {
  canWriteCollections,
  collectionPath,
  createCollection,
  parseCollectionQuery,
  type CollectionBody,
} from '~/utils/atproto/collections'
import { authRedirect } from '~/utils/atproto/helpers'

const route = useRoute('collections-new')
const { user, pending: userPending } = useAtproto()
const authModal = useModal('auth-modal')

// `?from=<did or handle>/<rkey>` duplicates an existing collection
const from = computed(() => parseCollectionQuery(route.query.from))
const {
  data: source,
  status: sourceStatus,
  error: sourceError,
  refresh: retrySource,
} = await useAsyncData(
  () => `collection-source:${from.value?.identifier}/${from.value?.rkey}`,
  () =>
    from.value
      ? $fetch<CollectionView>(collectionPath(from.value.identifier, from.value.rkey))
      : Promise.resolve(null),
)

// Undefined while checking. Asks rather than redirects, since declining leads back here.
const canWrite = shallowRef<boolean>()
onMounted(() => {
  watch(
    () => user.value?.did,
    async did => {
      if (did) canWrite.value = await canWriteCollections()
    },
    { immediate: true },
  )
})
function reconnect() {
  if (user.value) return authRedirect(user.value.handle, { redirectTo: route.fullPath })
}

const isSaving = shallowRef(false)
const saveError = shallowRef('')

async function save(body: CollectionBody) {
  if (isSaving.value) return
  isSaving.value = true
  saveError.value = ''
  let created
  try {
    created = await createCollection(body, user.value?.handle)
  } catch {
    saveError.value = $t('collections.editor.save_error')
    isSaving.value = false
    return
  }
  // Still saving as far as the form goes: it stays up until the new page has loaded
  await navigateTo({
    name: 'collections-identifier-rkey',
    params: {
      identifier: accountIdentifier({ did: created.did, handle: user.value?.handle }),
      rkey: created.rkey,
    },
    query: { created: '1' },
  })
}

const router = useRouter()
const canGoBack = useCanGoBack()
function cancel() {
  if (canGoBack.value) router.back()
  else navigateTo({ name: 'collections' })
}

useSeoMeta({
  title: () => $t('collections.new_title'),
  ogTitle: () => $t('collections.new_title'),
})
</script>

<template>
  <main class="container flex-1 flex flex-col gap-8 py-12 sm:py-16 w-full max-w-3xl">
    <h1 class="font-mono text-3xl sm:text-4xl font-medium">{{ $t('collections.new') }}</h1>

    <!-- A source that lands mid-edit would remount the editor and drop the user's input -->
    <div
      v-if="
        userPending ||
        (user?.handle && canWrite === undefined) ||
        (from && sourceStatus === 'pending')
      "
      class="flex flex-col gap-4"
    >
      <SkeletonBlock v-for="i in 3" :key="i" class="h-12 rounded-lg" />
    </div>
    <div
      v-else-if="!user?.handle"
      class="flex flex-col items-start gap-4 rounded-lg border border-border bg-bg-subtle p-6"
    >
      <p>{{ $t('collections.sign_in_to_create') }}</p>
      <ButtonBase variant="primary" @click="authModal.open()">
        {{ $t('auth.modal.connect') }}
      </ButtonBase>
    </div>
    <div
      v-else-if="!canWrite"
      class="flex flex-col items-start gap-4 rounded-lg border border-border bg-bg-subtle p-6"
    >
      <p>{{ $t('collections.reconnect_to_create') }}</p>
      <ButtonBase variant="primary" @click="reconnect">
        {{ $t('auth.modal.connect') }}
      </ButtonBase>
    </div>
    <!-- Opening a blank editor here would look like the duplicate silently lost everything -->
    <div
      v-else-if="sourceError"
      role="alert"
      class="flex flex-col items-start gap-4 rounded-lg border border-border bg-bg-subtle p-6"
    >
      <p>{{ $t('collections.duplicate_load_error') }}</p>
      <div class="flex flex-wrap items-center gap-4">
        <ButtonBase @click="retrySource()">{{ $t('common.retry') }}</ButtonBase>
        <LinkBase :to="{ name: 'collections-new' }">
          {{ $t('collections.duplicate_start_empty') }}
        </LinkBase>
      </div>
    </div>
    <CollectionEditor
      v-else
      :key="source?.uri ?? 'new'"
      :initial="source ?? undefined"
      :pending="isSaving"
      :error-message="saveError"
      @submit="save"
      @cancel="cancel"
    />
  </main>
</template>
