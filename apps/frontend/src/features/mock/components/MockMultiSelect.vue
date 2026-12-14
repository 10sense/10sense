<script setup lang="ts">
import { computed, ref } from 'vue'
import Multiselect from '@/features/app/components/multiselect'

/**
 * Several values: chosen from `options`, or typed in when there are none. Typed
 * text becomes a value on Enter and on leaving the field; commas and spaces
 * separate values.
 */
const props = defineProps<{
  id: string
  options?: string[]
  placeholder?: string
  small?: boolean
}>()
const model = defineModel<string[]>({ required: true })

const isTyped = computed(() => !props.options)
const typed = ref('')

function add(text: string) {
  typed.value = ''
  const values = text.split(/[\s,]+/).filter(Boolean)
  if (values.length) model.value = [...new Set([...model.value, ...values])]
}

/** The component blurs on Escape, which must not add the text. */
function onEscape(event: KeyboardEvent) {
  typed.value = ''
  // Escape closes the list, not the drawer around it.
  event.stopPropagation()
}
</script>

<template>
  <div
    :class="{ 'select-sm': small, 'multi-typed': isTyped }"
    @keydown.esc="onEscape"
  >
    <Multiselect
      :id="id"
      :model-value="model"
      :options="options ?? []"
      multiple
      :taggable="isTyped"
      tag-placeholder=""
      :close-on-select="false"
      :show-labels="false"
      :show-no-options="!isTyped"
      :show-no-results="!isTyped"
      :max-height="240"
      :placeholder="placeholder ?? (isTyped ? 'Add…' : 'Select…')"
      @update:model-value="model = $event"
      @search-change="typed = isTyped ? $event : ''"
      @tag="add"
      @close="add(typed)"
    >
      <template #noResult>No matches.</template>
      <template #noOptions>Nothing to choose from.</template>
      <template
        v-if="isTyped"
        #option="{ option }"
        >Add “{{ option.label }}”</template
      >
    </Multiselect>
  </div>
</template>

<style scoped lang="scss" src="@/features/app/components/multiselect/field.scss"></style>
<style scoped>
/* Nothing to choose from: no list to open. */
.multi-typed :deep(.multiselect__select) {
  display: none;
}
.multi-typed :deep(.multiselect__content-wrapper:not(:has(.multiselect__element))) {
  border: 0;
}
</style>
