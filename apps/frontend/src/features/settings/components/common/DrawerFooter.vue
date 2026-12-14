<script setup lang="ts">
import { computed } from 'vue'
import { BButton } from 'bootstrap-vue-next'

/**
 * Buttons for the `footer` slot of a `DetailDrawer` that does not use
 * `DetailForm` (which has its own): Cancel and Save for the form `formId`, or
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
  props.saving ? { 'aria-disabled': 'true' as const, class: 'disabled pe-auto' } : {}
)

/** Also blocks Enter in a field, which clicks Save. */
function blockWhileSaving(event: MouseEvent) {
  if (props.saving) event.preventDefault()
}
</script>

<template>
  <BButton
    variant="outline-secondary"
    @click="emit('close')"
  >
    {{ formId ? $t('common.cancel') : $t('common.close') }}
  </BButton>
  <BButton
    v-if="formId"
    type="submit"
    :form="formId"
    variant="primary"
    v-bind="saveAttrs"
    @click="blockWhileSaving"
  >
    {{ saving ? $t('common.saving') : $t('common.save') }}
  </BButton>
</template>
