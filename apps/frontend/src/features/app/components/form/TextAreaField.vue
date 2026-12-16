<script setup lang="ts">
import RequiredMark from './RequiredMark.vue'
import HelpTip from './HelpTip.vue'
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
  }>(),
  { name: undefined, help: undefined, error: undefined, placeholder: undefined, rows: 4 }
)
const model = defineModel<string>({ required: true })
const { error, required, valid, describedBy } = useFieldState(props)
</script>

<template>
  <div class="field">
    <div class="d-flex align-center ga-1 mb-1">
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
    <!-- No spell check for monospace: browsers may send the text to a service. -->
    <v-textarea
      :id="id"
      v-model="model"
      :name="name"
      :class="{ monospace }"
      :placeholder="placeholder"
      :readonly="readonly || undefined"
      :rows="rows"
      :error-messages="error"
      :base-color="valid ? 'success' : undefined"
      :color="valid ? 'success' : undefined"
      :aria-describedby="describedBy"
      :aria-invalid="error ? 'true' : undefined"
      :autocapitalize="monospace ? 'off' : undefined"
      :spellcheck="monospace ? false : undefined"
      autocomplete="off"
      hide-details
    />
    <div
      v-if="error"
      :id="`${id}-error`"
      class="field-message text-error"
    >
      {{ error }}
    </div>
  </div>
</template>

<style scoped src="./field.css"></style>
<style scoped>
.monospace :deep(textarea) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
</style>
