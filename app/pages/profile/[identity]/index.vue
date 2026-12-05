<script setup lang="ts">
import { useInfiniteScroll } from '@vueuse/core'
import { updateProfile as updateProfileUtil } from '~/utils/atproto/profile'
import { fetchProfileLikes } from '~/utils/atproto/likes'
import { fetchFollowedCollections, fetchUserCollections } from '~/utils/atproto/collections'
import type { CommandPaletteContextCommandInput } from '~/types/command-palette'
import { getSafeHttpUrl } from '#shared/utils/url'

const route = useRoute('profile-identity')
const identity = computed(() => route.params.identity)

const { data: profile, error: profileError } = await useFetch<NPMXProfile>(
  () => `/api/social/profile/${identity.value}`,
  {
    default: () => ({
      displayName: identity.value,
      description: '',
      website: '',
      recordExists: false,
    }),
  },
)
if (!profile.value || profileError.value?.statusCode === 404) {
  throw createError({
    statusCode: 404,
    statusMessage: $t('profile.not_found'),
    message: $t('profile.not_found_message', { handle: identity.value }),
  })
}

const { user, pending: userPending } = useAtproto()
const isEditing = ref(false)
const displayNameInput = ref()
const descriptionInput = ref()
const websiteInput = ref()
const isUpdateProfileActionPending = ref(false)

watchEffect(() => {
  if (isEditing.value) {
    if (profile) {
      displayNameInput.value = profile.value.displayName
      descriptionInput.value = profile.value.description
      websiteInput.value = profile.value.website
    }
  }
})

async function updateProfile() {
  if (!user.value?.handle || !displayNameInput.value) {
    return
  }

  isUpdateProfileActionPending.value = true
  const currentProfile = profile.value

  // optimistic update
  profile.value = {
    displayName: displayNameInput.value,
    description: descriptionInput.value || undefined,
    website: websiteInput.value || undefined,
    handle: profile.value.handle,
    recordExists: true,
  }

  try {
    const result = await updateProfileUtil(identity.value, {
      displayName: displayNameInput.value,
      description: descriptionInput.value || undefined,
      website: websiteInput.value || undefined,
    })

    if (result.success) {
      isEditing.value = false
    } else {
      profile.value = currentProfile
    }

    isUpdateProfileActionPending.value = false
  } catch (e) {
    profile.value = currentProfile
    isUpdateProfileActionPending.value = false
  }
}

const isOwnProfile = computed(
  () => !!user.value?.handle && user.value.handle === profile.value.handle,
)

const collections = usePagedCollections(cursor => fetchUserCollections(identity.value, cursor, 12))
const following = usePagedCollections(cursor =>
  fetchFollowedCollections(identity.value, cursor, 12),
)
onMounted(() => {
  collections.load()
  following.load()
})

const allLikesRecords = ref<string[]>([])
// undefined = not yet fetched, string = next page cursor, null = no more pages
const likesCursor = shallowRef<string | null | undefined>(undefined)
const likesError = shallowRef(false)

const hasMoreLikes = computed(() => typeof likesCursor.value === 'string')
const isLoadingInitialLikes = computed(() => likesCursor.value === undefined && !likesError.value)

const { isLoading: likesLoadingMore } = useInfiniteScroll(
  () => (import.meta.client ? window : null),
  async () => {
    try {
      const result = await fetchProfileLikes(identity.value, likesCursor.value ?? null, 20)
      allLikesRecords.value = [...allLikesRecords.value, ...(result.likes ?? [])]
      likesCursor.value = result.cursor ?? null
    } catch {
      likesError.value = true
    }
  },
  {
    distance: 200,
    // undefined (initial) → allow load; null (exhausted) → stop
    canLoadMore: () => likesCursor.value !== null,
  },
)

const showInviteSection = computed(() => {
  return (
    profile.value.recordExists === false &&
    !likesError.value &&
    allLikesRecords.value.length === 0 &&
    likesCursor.value !== undefined &&
    !userPending.value &&
    user.value?.handle !== profile.value.handle
  )
})

const inviteUrl = computed(() => {
  const text = $t('profile.invite.compose_text', { handle: profile.value.handle })
  return `https://bsky.app/intent/compose?text=${encodeURIComponent(text)}`
})
const safeProfileWebsiteUrl = computed(() => getSafeHttpUrl(profile.value.website))

useCommandPaletteContextCommands(
  computed((): CommandPaletteContextCommandInput[] => {
    const commands: CommandPaletteContextCommandInput[] = []

    if (user.value?.handle === profile.value.handle && !isEditing.value) {
      commands.push({
        id: 'profile-edit',
        group: 'actions',
        label: $t('common.edit'),
        keywords: [profile.value.handle ?? identity.value, $t('profile.display_name')],
        iconClass: 'i-lucide:square-pen',
        action: () => {
          isEditing.value = true
        },
      })
    }

    if (safeProfileWebsiteUrl.value) {
      commands.push({
        id: 'profile-website',
        group: 'links',
        label: $t('profile.website'),
        keywords: [profile.value.website ?? '', profile.value.handle ?? identity.value],
        iconClass: 'i-lucide:link',
        href: safeProfileWebsiteUrl.value,
      })
    }

    if (showInviteSection.value) {
      commands.push({
        id: 'profile-share-invite',
        group: 'actions',
        label: $t('profile.invite.share_button'),
        keywords: [profile.value.handle ?? identity.value, $t('profile.invite.message')],
        iconClass: 'i-lucide:send',
        href: inviteUrl.value,
      })
    }

    return commands
  }),
)

useSeoMeta({
  title: () => $t('profile.seo_title', { handle: identity.value }),
  description: () => $t('profile.seo_description', { handle: identity.value }),
})

defineOgImage(
  'Profile.takumi',
  {
    handle: () => profile.value.handle || identity.value,
    displayName: () => profile.value.displayName || '',
    description: () => profile.value.description || '',
  },
  {
    alt: () =>
      `Profile card for ${profile.value.displayName || profile.value.handle || identity.value}`,
  },
)
</script>

<template>
  <main class="container flex-1 flex flex-col py-8 sm:py-12 w-full">
    <!-- Header -->
    <header class="mb-8 pb-8 border-b border-border">
      <!-- Editing Profile -->
      <form v-if="isEditing" class="flex flex-col flex-wrap gap-4" @submit.prevent="updateProfile">
        <label for="displayName" class="text-sm flex flex-col gap-2">
          {{ $t('profile.display_name') }}
          <input
            required
            name="displayName"
            type="text"
            class="w-full min-w-25 bg-bg-subtle border border-border rounded-md ps-3 pe-3 py-1.5 font-mono text-sm text-fg placeholder:text-fg-subtle transition-[border-color,outline-color] duration-300 hover:border-fg-subtle outline-2 outline-transparent focus:border-accent focus-visible:(outline-2 outline-accent/70)"
            v-model="displayNameInput"
          />
        </label>
        <label for="description" class="text-sm flex flex-col gap-2">
          {{ $t('profile.description') }}
          <input
            name="description"
            type="text"
            :placeholder="$t('profile.no_description')"
            v-model="descriptionInput"
            class="w-full min-w-25 bg-bg-subtle border border-border rounded-md ps-3 pe-3 py-1.5 font-mono text-sm text-fg placeholder:text-fg-subtle transition-[border-color,outline-color] duration-300 hover:border-fg-subtle outline-2 outline-transparent focus:border-accent focus-visible:(outline-2 outline-accent/70)"
          />
        </label>
        <label for="website" class="text-sm flex flex-col gap-2">
          {{ $t('profile.website') }}
          <input
            name="website"
            type="url"
            :placeholder="$t('profile.website_placeholder')"
            v-model="websiteInput"
            class="w-full min-w-25 bg-bg-subtle border border-border rounded-md ps-3 pe-3 py-1.5 font-mono text-sm text-fg placeholder:text-fg-subtle transition-[border-color,outline-color] duration-300 hover:border-fg-subtle outline-2 outline-transparent focus:border-accent focus-visible:(outline-2 outline-accent/70)"
          />
        </label>
        <div class="flex gap-4 items-center font-mono text-sm">
          <h2>@{{ profile?.handle }}</h2>
          <ButtonBase @click="isEditing = false" type="button">
            {{ $t('common.cancel') }}
          </ButtonBase>
          <ButtonBase variant="primary" :disabled="isUpdateProfileActionPending" type="submit">
            {{ $t('common.save') }}
          </ButtonBase>
        </div>
      </form>

      <!-- Display Profile -->
      <div v-else class="flex flex-col flex-wrap gap-4">
        <h1 v-if="profile.displayName" class="font-mono text-2xl sm:text-3xl font-medium">
          {{ profile.displayName }}
        </h1>
        <p v-if="profile.description">{{ profile.description }}</p>
        <div class="flex gap-4 items-center font-mono text-sm">
          <h2>@{{ profile.handle ?? identity }}</h2>
          <LinkBase
            v-if="safeProfileWebsiteUrl"
            :to="safeProfileWebsiteUrl"
            classicon="i-lucide:link"
          >
            {{ profile.website }}
          </LinkBase>
          <ButtonBase
            @click="isEditing = true"
            :class="user?.handle === profile?.handle ? '' : 'invisible'"
            class="hidden sm:inline-flex"
          >
            {{ $t('common.edit') }}
          </ButtonBase>
        </div>
      </div>
    </header>

    <section
      v-if="
        collections.items.value.length > 0 ||
        isOwnProfile ||
        collections.isLoading.value ||
        collections.error.value
      "
      class="flex flex-col gap-8 mb-12"
      aria-labelledby="profile-collections-heading"
    >
      <div class="flex flex-wrap items-center justify-between gap-4">
        <h2
          id="profile-collections-heading"
          class="font-mono text-2xl sm:text-3xl font-medium min-w-0 break-words"
        >
          {{ $t('profile.collections') }}
        </h2>
        <LinkBase
          v-if="isOwnProfile"
          variant="button-secondary"
          classicon="i-lucide:plus"
          :to="{ name: 'collections-new' }"
        >
          {{ $t('collections.new') }}
        </LinkBase>
      </div>
      <CollectionGrid
        :items="collections.items.value"
        :pending="collections.isLoading.value"
        :loading-more="collections.isLoading.value"
        :error="collections.error.value"
        :has-more="collections.hasMore.value"
        :empty-text="$t('collections.empty')"
        :skeletons="3"
        @load-more="collections.load"
      />
    </section>

    <section
      v-if="
        following.items.value.length > 0 ||
        isOwnProfile ||
        following.isLoading.value ||
        following.error.value
      "
      class="flex flex-col gap-8 mb-12"
      aria-labelledby="profile-following-heading"
    >
      <h2
        id="profile-following-heading"
        class="font-mono text-2xl sm:text-3xl font-medium min-w-0 break-words"
      >
        {{ $t('profile.following_collections') }}
      </h2>
      <CollectionGrid
        :items="following.items.value"
        :pending="following.isLoading.value"
        :loading-more="following.isLoading.value"
        :error="following.error.value"
        :has-more="following.hasMore.value"
        :empty-text="$t('profile.no_following_collections')"
        :skeletons="3"
        @load-more="following.load"
      />
    </section>

    <section class="flex flex-col gap-8">
      <h2
        class="font-mono text-2xl sm:text-3xl font-medium min-w-0 break-words"
        :title="$t('profile.likes')"
        dir="ltr"
      >
        {{ $t('profile.likes') }}
        <span>({{ allLikesRecords.length ?? 0 }})</span>
      </h2>
      <div v-if="isLoadingInitialLikes" class="flex flex-col gap-4">
        <SkeletonBlock v-for="i in 4" :key="i" class="h-16 rounded-lg" />
      </div>
      <div v-else-if="likesError">
        <p>{{ $t('common.error') }}</p>
      </div>
      <template v-else-if="allLikesRecords.length > 0">
        <ol class="list-none m-0 p-0 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <li v-for="like in allLikesRecords" :key="like">
            <PackageLikeCard :packageUrl="like" />
          </li>
        </ol>
      </template>

      <!-- Loading more indicator -->
      <div v-if="likesLoadingMore" class="flex items-center justify-center py-4 gap-2">
        <span class="i-svg-spinners:ring-resize w-4 h-4" aria-hidden="true" />
        <span class="text-fg-muted text-sm">{{ $t('common.loading_more') }}</span>
      </div>

      <!-- End of results -->
      <p
        v-else-if="!hasMoreLikes && allLikesRecords.length > 0"
        class="py-4 text-center text-fg-subtle font-mono text-sm"
      >
        {{ $t('common.end_of_results') }}
      </p>

      <!-- Invite section: shown when user does not have npmx profile or any like lexicons -->
      <div
        v-if="showInviteSection"
        class="flex flex-col items-start gap-4 p-6 bg-bg-subtle border border-border rounded-lg"
      >
        <p class="text-fg-muted">
          {{ $t('profile.invite.message') }}
        </p>
        <LinkBase variant="button-secondary" classicon="i-simple-icons:bluesky" :to="inviteUrl">
          {{ $t('profile.invite.share_button') }}
        </LinkBase>
      </div>
    </section>
  </main>
</template>
