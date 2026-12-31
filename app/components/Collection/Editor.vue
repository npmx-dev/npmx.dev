<script setup lang="ts">
import type { CollectionItemView, CollectionView } from '#shared/types/social'
import * as v from 'valibot'
import { CollectionBodySchema, CollectionSubjectRefSchema } from '#shared/schemas/social'
import { parseSubjectRef } from '#shared/utils/collections'
import {
  MAX_COLLECTION_DESCRIPTION_LENGTH,
  MAX_COLLECTION_ITEMS,
  MAX_COLLECTION_NAME_LENGTH,
  MAX_COLLECTION_NOTE_LENGTH,
  packageSubjectRef,
} from '#shared/utils/constants'
import { resolveSubjectRefInput, type CollectionBody } from '~/utils/atproto/collections'

const props = defineProps<{
  /** The collection being edited or duplicated */
  initial?: Pick<CollectionView, 'name' | 'description' | 'items'>
  pending?: boolean
  /** Shown above the actions, e.g. a save or conflict error */
  errorMessage?: string
}>()

const emit = defineEmits<{
  submit: [body: CollectionBody]
  cancel: []
}>()

type NewItem = { subjectRef: string; note?: string; collection?: { name: string } }

const collectionTitle = useCollectionTitle()

function labelFor(item: CollectionItemView | NewItem) {
  if ('collection' in item && item.collection) return collectionTitle(item.collection)
  const subject = parseSubjectRef(item.subjectRef)
  return subject?.kind === 'package' ? subject.packageName : item.subjectRef
}

const isRecognized = (item: NewItem) => v.is(CollectionSubjectRefSchema, item.subjectRef)

let nextKey = 0
const toItem = (item: CollectionItemView | NewItem) => ({
  subjectRef: item.subjectRef,
  note: item.note,
  label: labelFor(item),
  key: nextKey++,
})
const name = shallowRef(props.initial?.name ?? '')
const description = shallowRef(props.initial?.description ?? '')
const items = ref((props.initial?.items ?? []).map(toItem))

const newItemInput = shallowRef('')
const addError = shallowRef('')
const pendingLink = shallowRef<Promise<void> | null>(null)
const isFull = computed(() => items.value.length >= MAX_COLLECTION_ITEMS)
const addHintId = useId()
const addErrorId = useId()
const invalidReasonId = useId()

const packageNamesInCollection = computed(() =>
  items.value.flatMap(item => {
    const subject = parseSubjectRef(item.subjectRef)
    return subject?.kind === 'package' ? [subject.packageName] : []
  }),
)

function pushItem(newItem: NewItem) {
  if (isFull.value) return
  const existing = items.value.find(item => item.subjectRef === newItem.subjectRef)
  const item = existing ?? toItem(newItem)
  if (!existing) items.value.push(item)
  newItemInput.value = ''
  addError.value = ''
  // Filling the last slot unmounts the focused add controls
  if (isFull.value) void nextTick(() => itemControl(item.key, 'remove')?.focus())
  // Focus stays in the cleared input, so nothing else tells a screen reader it worked
  polite(
    existing
      ? $t('collections.editor.already_added', { name: item.label })
      : $t('collections.editor.added', { name: item.label }),
  )
}

function addPackage(packageName: string) {
  pushItem({ subjectRef: packageSubjectRef(packageName) })
}

// Free text only counts if it's an exact package match or a link, so typos don't become items.
async function addFromText(text: string, exactMatch: boolean) {
  addError.value = ''
  // The list leaves out what's already here, so the typeahead can't match it
  if (exactMatch || packageNamesInCollection.value.includes(text)) {
    addPackage(text)
    return
  }
  if (!/^(?:at|https?):\/\//.test(text)) {
    addError.value = $t('collections.editor.invalid_item')
    return
  }
  if (pendingLink.value) return
  pendingLink.value = addLink(text)
  await pendingLink.value
  pendingLink.value = null
}

async function addLink(text: string) {
  const newItem = await resolveSubjectRefInput(text)
  if (!newItem) {
    addError.value = $t('collections.editor.invalid_item')
    return
  }
  const typed = newItemInput.value
  pushItem(newItem)
  // Adding clears the input, but it may hold something else by now
  if (typed.trim() !== text) newItemInput.value = typed
}

const { polite } = useAnnouncer()
const listRef = useTemplateRef('list')
const typeahead = useTemplateRef('typeahead')
const nameInput = useTemplateRef('nameInput')
const form = useTemplateRef('form')
const itemControl = (key: number, action: string) =>
  listRef.value?.querySelector<HTMLElement>(
    `[data-item-key="${key}"] [data-action="${action}"]:not(:disabled)`,
  )

// Reordering re-renders the row and removing deletes it, either of which drops focus to <body>
async function move(index: number, offset: -1 | 1) {
  const target = index + offset
  if (target < 0 || target >= items.value.length) return
  const [item] = items.value.splice(index, 1)
  items.value.splice(target, 0, item!)
  polite(
    $t('collections.editor.moved', {
      name: item!.label,
      position: $n(target + 1),
      total: $n(items.value.length),
    }),
  )
  await nextTick()
  // At either end the pressed arrow is now disabled, so fall back to the other one
  ;(
    itemControl(item!.key, offset < 0 ? 'up' : 'down') ??
    itemControl(item!.key, offset < 0 ? 'down' : 'up')
  )?.focus()
}

async function remove(index: number) {
  const [item] = items.value.splice(index, 1)
  polite($t('collections.editor.removed', { name: item!.label }))
  await nextTick()
  const next = items.value[index] ?? items.value[index - 1]
  ;(next
    ? itemControl(next.key, 'remove')
    : document.getElementById('collection-add-item')
  )?.focus()
}

const body = computed<CollectionBody>(() => ({
  name: name.value,
  description: description.value || undefined,
  items: items.value.map(({ subjectRef, note }) => ({ subjectRef, note: note || undefined })),
}))
// Records from other apps can hold things we won't write back, so say what to fix rather than
// leaving Save mysteriously disabled.
const invalid = computed<{ reason: string; field?: string } | null>(() => {
  const result = v.safeParse(CollectionBodySchema, body.value)
  if (result.success) return null
  if (!name.value.trim()) return { reason: $t('collections.editor.name_required'), field: 'name' }
  if (items.value.some(item => !isRecognized(item))) {
    return { reason: $t('collections.editor.unrecognized_items') }
  }
  const excess = items.value.length - MAX_COLLECTION_ITEMS
  if (excess > 0) {
    const reason = $t(
      'collections.editor.too_many_items',
      { count: $n(excess), max: $n(MAX_COLLECTION_ITEMS) },
      excess,
    )
    return { reason }
  }
  // Only lengths are left
  const [field, index] = result.issues[0].path?.map(({ key }) => key) ?? []
  if (field === 'name') {
    const max = $n(MAX_COLLECTION_NAME_LENGTH)
    return { reason: $t('collections.editor.name_too_long', { max }), field }
  }
  if (field === 'description') {
    const max = $n(MAX_COLLECTION_DESCRIPTION_LENGTH)
    return { reason: $t('collections.editor.description_too_long', { max }), field }
  }
  const item = items.value[Number(index)]!
  const max = $n(MAX_COLLECTION_NOTE_LENGTH)
  return {
    reason: $t('collections.editor.note_too_long', { name: item.label, max }),
    field: `note-${item.key}`,
  }
})
// Only after a save attempt, so a blank new form doesn't open with an error
const showInvalidReason = shallowRef(false)
const invalidAttrs = (field: string) =>
  showInvalidReason.value && invalid.value?.field === field
    ? { 'aria-invalid': true, 'aria-describedby': invalidReasonId }
    : {}

async function submit() {
  if (props.pending) return
  if (pendingLink.value) {
    await pendingLink.value
    if (addError.value) return
  }
  if (invalid.value) {
    // An alert that's already showing isn't read out again
    if (showInvalidReason.value) polite(invalid.value.reason)
    showInvalidReason.value = true
    await nextTick()
    form.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    return
  }
  emit('submit', body.value)
}

// The form is inert while saving, since edits made then wouldn't be saved. That drops focus, so
// give it back if the save failed and we're still here.
const submitButton = useTemplateRef('submitButton')
watch(
  () => props.pending,
  async pending => {
    if (pending) {
      polite($t('collections.editor.saving'))
      return
    }
    await nextTick()
    submitButton.value?.focus()
  },
)

defineExpose({ focus: () => nameInput.value?.focus() })
</script>

<template>
  <!-- novalidate: the browser's bubble would pre-empt our alert, which says what to fix -->
  <form
    ref="form"
    class="flex flex-col gap-6"
    novalidate
    :inert="pending || undefined"
    @submit.prevent="submit"
  >
    <p class="flex items-start gap-2 rounded-lg border border-border bg-bg-subtle p-4 text-sm">
      <span class="i-lucide:globe mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {{ $t('collections.editor.public_notice') }}
    </p>

    <label class="flex flex-col gap-2 text-sm">
      {{ $t('collections.editor.name') }}
      <InputBase
        ref="nameInput"
        v-model="name"
        required
        :no-correct="false"
        v-bind="invalidAttrs('name')"
      />
    </label>

    <label class="flex flex-col gap-2 text-sm">
      {{ $t('collections.editor.description') }}
      <InputBase v-model="description" :no-correct="false" v-bind="invalidAttrs('description')" />
    </label>

    <fieldset class="flex flex-col gap-3 border-0 p-0 m-0">
      <legend class="mb-3 text-sm">
        {{ $t('collections.editor.items') }}
        <span class="text-fg-subtle">
          ({{ $t('collections.editor.item_limit', { max: $n(MAX_COLLECTION_ITEMS) }) }})
        </span>
      </legend>

      <!-- role: Safari drops list semantics from list-style: none -->
      <ol
        v-if="items.length > 0"
        ref="list"
        role="list"
        class="m-0 flex list-none flex-col gap-2 p-0"
      >
        <li
          v-for="(item, index) in items"
          :key="item.key"
          :data-item-key="item.key"
          class="flex flex-col gap-2 rounded-lg border border-border bg-bg-subtle p-3"
        >
          <div class="flex items-center gap-2 min-w-0">
            <span class="font-mono text-sm truncate min-w-0 flex-1" :title="item.subjectRef">
              {{ item.label }}
            </span>
            <span
              v-if="!isRecognized(item)"
              class="font-mono text-xs text-red-700 dark:text-red-400 shrink-0"
            >
              {{ $t('collections.editor.unrecognized') }}
            </span>
            <ButtonBase
              classicon="i-lucide:arrow-up"
              data-action="up"
              :disabled="index === 0"
              :aria-label="$t('collections.editor.move_up', { name: item.label })"
              @click="move(index, -1)"
            />
            <ButtonBase
              classicon="i-lucide:arrow-down"
              data-action="down"
              :disabled="index === items.length - 1"
              :aria-label="$t('collections.editor.move_down', { name: item.label })"
              @click="move(index, 1)"
            />
            <ButtonBase
              classicon="i-lucide:x"
              data-action="remove"
              :aria-label="$t('collections.editor.remove', { name: item.label })"
              @click="remove(index)"
            />
          </div>
          <InputBase
            v-model="item.note"
            size="sm"
            :no-correct="false"
            :placeholder="$t('collections.editor.note_placeholder')"
            :aria-label="$t('collections.editor.note_for', { name: item.label })"
            v-bind="invalidAttrs(`note-${item.key}`)"
          />
        </li>
      </ol>

      <div v-if="!isFull" class="flex flex-col gap-2">
        <div class="flex items-end gap-2">
          <PackageTypeahead
            v-model:query="newItemInput"
            input-id="collection-add-item"
            :label="$t('collections.editor.add_item_label')"
            :placeholder="$t('collections.editor.add_item_placeholder')"
            :describedby="addError ? `${addHintId} ${addErrorId}` : addHintId"
            :exclude="packageNamesInCollection"
            ref="typeahead"
            class="flex-1 min-w-0"
            @select="addPackage"
            @submit="addFromText"
          />
          <ButtonBase
            :aria-disabled="!!pendingLink || undefined"
            :class="{ 'opacity-40 cursor-not-allowed': pendingLink }"
            @click="typeahead?.submit()"
          >
            {{ $t('collections.editor.add') }}
          </ButtonBase>
        </div>
        <p :id="addHintId" class="text-xs text-fg-subtle">
          {{ $t('collections.editor.add_item_hint') }}
        </p>
        <p
          v-if="addError"
          :id="addErrorId"
          role="alert"
          class="font-mono text-sm text-red-700 dark:text-red-400"
        >
          {{ addError }}
        </p>
      </div>
    </fieldset>

    <Alert v-if="showInvalidReason && invalid" :id="invalidReasonId" variant="error">
      {{ invalid.reason }}
    </Alert>
    <Alert v-if="errorMessage" variant="error">{{ errorMessage }}</Alert>

    <div class="flex gap-3">
      <ButtonBase
        ref="submitButton"
        type="submit"
        variant="primary"
        :class="{ 'opacity-40': pending }"
      >
        {{ pending ? $t('collections.editor.saving') : $t('common.save') }}
      </ButtonBase>
      <ButtonBase @click="emit('cancel')">{{ $t('common.cancel') }}</ButtonBase>
    </div>
  </form>
</template>
