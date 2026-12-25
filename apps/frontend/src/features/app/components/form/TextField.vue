<script setup lang="ts">
import FieldFrame from './FieldFrame.vue'
import { computed } from 'vue'
import { useFormContext } from '@/features/app/composables/useFormChecks'
import { useFieldState } from './useFieldState'

/**
 * Labelled text input with an (i) help popover and a server/client error
 * message. The `prepend` and `append` slots add buttons beside the input.
 * Given a `name` inside a form, its message, required and valid state come
 * from the form's checks, and so does the keyboard of a field that only takes a
 * number.
 */
const props = defineProps<{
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
  type?: 'text' | 'password'
  /** Defaults to "off", and to "new-password" for a password. */
  autocomplete?: string
  /** Instead of the form's: a field whose checks the form does not have. */
  inputmode?: 'text' | 'numeric' | 'decimal'
  readonly?: boolean
  /** The value's unit, at the end of the field, e.g. "%"; also shown while it is empty. */
  suffix?: string
}>()
const model = defineModel<string>({ required: true })
const { error, required, valid } = useFieldState(props)
const form = useFormContext()
const keyboard = computed(
  () => props.inputmode ?? (props.name ? form?.inputmodeOf(props.name) : undefined)
)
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
    <v-text-field
      :id="id"
      v-model="model"
      :name="name"
      :type="type ?? 'text'"
      :placeholder="placeholder"
      :inputmode="keyboard"
      :readonly="readonly || undefined"
      :suffix="suffix"
      :persistent-placeholder="suffix !== undefined"
      :autocomplete="autocomplete ?? (type === 'password' ? 'new-password' : 'off')"
      :error-messages="error"
      :base-color="valid ? 'success' : undefined"
      :color="valid ? 'success' : undefined"
      :aria-describedby="describedBy"
      :aria-invalid="error ? 'true' : undefined"
      hide-details
    >
      <template
        v-if="$slots.prepend"
        #prepend
      >
        <slot name="prepend" />
      </template>
      <template
        v-if="$slots.append"
        #append
      >
        <slot name="append" />
      </template>
    </v-text-field>
  </FieldFrame>
</template>
