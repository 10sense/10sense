<script setup lang="ts">
import SaveButton from './SaveButton.vue'

/**
 * Buttons for the `footer` slot of a `RouteDrawer` that does not use
 * `FormDrawer` (which has its own): Cancel and Save for the form `formId`, or
 * Close only when there is none.
 */
const props = withDefaults(
  defineProps<{
    /** The id of the form that Save submits. Without it there is nothing to save. */
    formId?: string
    saving?: boolean
    /** The form has no edits: Save has nothing to save. */
    clean?: boolean
  }>(),
  { formId: undefined, saving: false, clean: false }
)
const emit = defineEmits<{ close: [] }>()

/** Also blocks Enter in a field, which clicks Save. */
function blockWhileSaving(event: MouseEvent) {
  if (props.saving) event.preventDefault()
}
</script>

<template>
  <v-btn
    variant="outlined"
    :disabled="saving"
    @click="emit('close')"
  >
    {{ formId ? $t('common.cancel') : $t('common.close') }}
  </v-btn>
  <SaveButton
    v-if="formId"
    :form="formId"
    :busy="saving"
    :clean="clean"
    :label="saving ? $t('common.saving') : undefined"
    @click="blockWhileSaving"
  />
</template>
