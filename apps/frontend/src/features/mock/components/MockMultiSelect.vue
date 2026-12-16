<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'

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

function update(values: string[] | null) {
  model.value = [...new Set((values ?? []).map((value) => value.trim()).filter(Boolean))]
}

/** Typed text becomes a value on a comma or a space; Vuetify splits pasted text. */
const combobox = useTemplateRef<{ search: string }>('combobox')
function onKeydown(event: KeyboardEvent) {
  if ((event.key !== ',' && event.key !== ' ') || event.isComposing || !combobox.value) return
  event.preventDefault()
  update([...model.value, combobox.value.search])
  combobox.value.search = ''
}
</script>

<template>
  <!-- Escape closes the list, not the drawer around it. -->
  <div @keydown.esc.stop>
    <v-combobox
      v-if="isTyped"
      ref="combobox"
      :id="id"
      :model-value="model"
      :placeholder="placeholder ?? 'Add…'"
      :delimiters="[',', ' ']"
      :menu-icon="undefined"
      hide-no-data
      @keydown="onKeydown"
      multiple
      chips
      closable-chips
      hide-details
      @update:model-value="update"
    />
    <v-autocomplete
      v-else
      :id="id"
      :model-value="model"
      :items="options"
      :placeholder="placeholder ?? 'Select…'"
      multiple
      chips
      closable-chips
      hide-details
      @update:model-value="update"
    />
  </div>
</template>
