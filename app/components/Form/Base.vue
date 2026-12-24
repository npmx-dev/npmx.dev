<script setup lang="ts">
defineOptions({
  name: 'FormBase',
})

const model = defineModel<string>({ default: '' })

defineProps<{
  id: string
  label: string
  type?: string
  placeholder?: string
  disabled?: boolean
}>()
</script>

<template>
  <div>
    <label :for="id" class="block mb-1 font-mono text-fg-subtle tracking-wide uppercase text-2xs">
      {{ label }}
    </label>
    <InputBase
      :id="id"
      v-model="model"
      :type="type"
      :name="id"
      :placeholder="placeholder"
      size="sm"
      :disabled="disabled"
      class="w-full"
    />
  </div>
</template>
