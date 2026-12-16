<script setup lang="ts">
import { useFieldState } from './useFieldState'
import { computed, useTemplateRef } from 'vue'
import type { Option } from '@shared/zod/common.dto'
import FieldFrame from './FieldFrame.vue'

/**
 * Several values, as chips in one field: chosen from `options`, or typed in when
 * there are none. Typed text becomes a value on Enter and on leaving the field;
 * commas and spaces separate values. `MultiSelectField` shows checkboxes instead.
 */
const props = defineProps<{
  id: string
  label: string
  /** The field's key: inside a form, its message and required state come from the form's checks. */
  name?: string
  /** Marks the label: the field must have a value. */
  required?: boolean
  options?: Option[]
  help?: string
  /** A link after the help, to read more. */
  helpLink?: { href: string; text: string }
  error?: string
  /** Instead of "Add…" or "Select…", e.g. "Required". */
  placeholder?: string
}>()
const model = defineModel<string[]>({ required: true })
const { error, required } = useFieldState(props)

const isTyped = computed(() => !props.options)
/** Values the options do not have (any more) stay, under their own name. */
const items = computed(() => {
  const options = props.options ?? []
  const known = new Set(options.map(({ value }) => value))
  return [
    ...options,
    ...model.value.filter((v) => !known.has(v)).map((v) => ({ value: v, label: v })),
  ]
})

function update(values: (string | Option)[] | null) {
  const typed = (values ?? []).map((value) => (typeof value === 'string' ? value : value.value))
  model.value = [...new Set(typed.map((value) => value.trim()).filter(Boolean))]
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
  <FieldFrame
    :id="id"
    v-slot="{ describedBy }"
    :label="label"
    :required="required"
    :filled="model.length > 0"
    :help="help"
    :help-link="helpLink"
    :error="error"
  >
    <!-- Escape closes the list, not the drawer around it. -->
    <div @keydown.esc.stop>
      <v-combobox
        v-if="isTyped"
        ref="combobox"
        :id="id"
        :model-value="model"
        :placeholder="placeholder ?? $t('app.multiselect.add')"
        :delimiters="[',', ' ']"
        :error="!!error"
        :aria-describedby="describedBy"
        :aria-invalid="error ? 'true' : undefined"
        :menu-icon="undefined"
        :hide-no-data="true"
        @keydown="onKeydown"
        multiple
        chips
        hide-details
        @update:model-value="update"
      >
        <template #chip="{ props: chipProps, internalItem: item }">
          <v-chip
            v-bind="chipProps"
            :close-label="$t('app.multiselect.remove', { value: item.title })"
            closable
          />
        </template>
      </v-combobox>
      <v-autocomplete
        v-else
        :id="id"
        :model-value="model"
        :items="items"
        item-title="label"
        item-value="value"
        :placeholder="placeholder ?? $t('app.multiselect.select')"
        :no-data-text="$t('app.multiselect.no_matches')"
        :error="!!error"
        :aria-describedby="describedBy"
        :aria-invalid="error ? 'true' : undefined"
        multiple
        chips
        hide-details
        @update:model-value="update"
      >
        <template #chip="{ props: chipProps, internalItem: item }">
          <v-chip
            v-bind="chipProps"
            :close-label="$t('app.multiselect.remove', { value: item.title })"
            closable
          />
        </template>
      </v-autocomplete>
    </div>
  </FieldFrame>
</template>
