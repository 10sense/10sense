<script setup lang="ts">
import FieldFrame from './FieldFrame.vue'
import { useFieldState } from './useFieldState'

/**
 * Labelled multi-line text input with an (i) help popover and an error message.
 * Given a `name` inside a form, its message, required and valid state come from
 * the form's checks.
 */
const props = withDefaults(
  defineProps<{
    id: string
    label: string
    name?: string
    /** Marks the label: the field must have a value. */
    required?: boolean
    /** Passed its checks: the control shows so. */
    valid?: boolean
    help?: string
    error?: string
    placeholder?: string
    readonly?: boolean
    /** Height in lines; the user can drag it taller. */
    rows?: number
    /** For keys, certificates and the like: fixed-width and not spell-checked. */
    monospace?: boolean
    /** The id of a note about the field, elsewhere on the page. */
    noteId?: string
  }>(),
  {
    name: undefined,
    help: undefined,
    error: undefined,
    placeholder: undefined,
    rows: 4,
    noteId: undefined,
  }
)
const model = defineModel<string>({ required: true })
const { error, required, valid } = useFieldState(props)
</script>

<template>
  <FieldFrame
    :id="id"
    v-slot="{ describedBy }"
    :label="label"
    :required="required"
    :filled="model.trim() !== ''"
    :help="help"
    :error="error"
  >
    <!-- No spell check for monospace: browsers may send the text to a service. -->
    <v-textarea
      :id="id"
      v-model="model"
      :name="name"
      :class="{ 'text-mono': monospace }"
      :placeholder="placeholder"
      :readonly="readonly || undefined"
      :rows="rows"
      :error-messages="error"
      :base-color="valid ? 'success' : undefined"
      :color="valid ? 'success' : undefined"
      :aria-describedby="[describedBy, noteId].filter(Boolean).join(' ') || undefined"
      :aria-invalid="error ? 'true' : undefined"
      :autocapitalize="monospace ? 'off' : undefined"
      :spellcheck="monospace ? false : undefined"
      autocomplete="off"
      hide-details
    />
  </FieldFrame>
</template>
