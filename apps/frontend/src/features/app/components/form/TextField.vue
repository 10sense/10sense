<script setup lang="ts">
import RequiredMark from './RequiredMark.vue'
import HelpTip from './HelpTip.vue'
import { useFieldState } from './useFieldState'

/**
 * Labelled text input with an (i) help popover and a server/client error
 * message. The `prepend` and `append` slots add buttons beside the input.
 * Given a `name` inside a form, its message, required and valid state come
 * from the form's checks.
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
  inputmode?: 'text' | 'numeric' | 'decimal'
  readonly?: boolean
  /** The value's unit, at the end of the field, e.g. "%"; also shown while it is empty. */
  suffix?: string
}>()
const model = defineModel<string>({ required: true })
const { error, required, valid, describedBy } = useFieldState(props)
</script>

<template>
  <div class="field">
    <div class="d-flex align-center ga-1 mb-1">
      <!-- Vuetify labels its input by `<id>-label`. -->
      <label
        :id="`${id}-label`"
        :for="id"
        class="field-label"
        >{{ label
        }}<RequiredMark
          v-if="required"
          :filled="model.trim() !== ''"
      /></label>
      <HelpTip
        v-if="help"
        :id="`${id}-help`"
        :label="label"
        :text="help"
      />
    </div>
    <v-text-field
      :id="id"
      v-model="model"
      :name="name"
      :type="type ?? 'text'"
      :placeholder="placeholder"
      :inputmode="inputmode"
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
    <div
      :id="`${id}-error`"
      class="field-message text-error"
    >
      {{ error || '\u00a0' }}
    </div>
  </div>
</template>
