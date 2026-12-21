<script setup lang="ts">
import { computed } from 'vue'

/**
 * Buttons for the `footer` slot of a `DetailDrawer` that does not use
 * `EditorDrawer` (which has its own): Cancel and Save for the form `formId`, or
 * Close only when there is none.
 */
const props = withDefaults(
  defineProps<{
    /** The id of the form that Save submits. Without it there is nothing to save. */
    formId?: string
    saving?: boolean
  }>(),
  { formId: undefined, saving: false }
)
const emit = defineEmits<{ close: [] }>()

/** Not natively disabled while saving: that would lose the keyboard focus. */
const saveAttrs = computed(() =>
  props.saving
    ? { 'aria-disabled': 'true' as const, class: 'v-btn--disabled pointer-events-auto' }
    : {}
)

/** Also blocks Enter in a field, which clicks Save. */
function blockWhileSaving(event: MouseEvent) {
  if (props.saving) event.preventDefault()
}
</script>

<template>
  <v-btn
    variant="outlined"
    @click="emit('close')"
  >
    {{ formId ? $t('common.cancel') : $t('common.close') }}
  </v-btn>
  <v-btn
    v-if="formId"
    type="submit"
    :form="formId"
    color="primary"
    variant="flat"
    v-bind="saveAttrs"
    @click="blockWhileSaving"
  >
    {{ saving ? $t('common.saving') : $t('common.save') }}
  </v-btn>
</template>
