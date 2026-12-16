<script setup lang="ts">
import { useFieldState } from './useFieldState'
import HelpTip from './HelpTip.vue'

/** Labelled checkbox (or switch) with an (i) help popover and an error message. */
const props = defineProps<{
  id: string
  label: string
  /** The field's key: inside a form, its message and required state come from the form's checks. */
  name?: string
  help?: string
  error?: string
  switch?: boolean
}>()
const model = defineModel<boolean>({ required: true })

const { error, describedBy } = useFieldState(props)
</script>

<template>
  <div class="field">
    <div class="d-flex align-center ga-1">
      <v-switch
        v-if="props.switch"
        :id="id"
        v-model="model"
        :label="label"
        :error="!!error"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
        class="flex-grow-0"
        hide-details
        role="switch"
      />
      <v-checkbox
        v-else
        :id="id"
        v-model="model"
        :label="label"
        :error="!!error"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
        class="flex-grow-0"
        hide-details
      />
      <HelpTip
        v-if="help"
        :id="`${id}-help`"
        :label="label"
        :text="help"
      />
    </div>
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
