<script setup lang="ts">
import { useFieldState } from './useFieldState'
import RequiredMark from './RequiredMark.vue'
import HelpTip from './HelpTip.vue'

/** Label, help popover and error message around a control given as the slot. */
const props = defineProps<{
  id: string
  label: string
  /** The field's key: inside a form, its message and required state come from the form's checks. */
  name?: string
  help?: string
  /** A link after the help, to read more. */
  helpLink?: { href: string; text: string }
  error?: string
  /** Marks the label: the field must have a value. */
  required?: boolean
  /** The field has a value: the mark is muted. */
  filled?: boolean
}>()

const { error, required, describedBy } = useFieldState(props)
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
          :filled="filled"
      /></label>
      <HelpTip
        v-if="help"
        :id="`${id}-help`"
        :label="label"
        :text="help"
        :link="helpLink"
      />
    </div>
    <slot :described-by="describedBy" />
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
