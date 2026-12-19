<script setup lang="ts">
import { watch } from 'vue'
import { text } from '@shared/i18n/message'
import { bus } from '@/lib/bus'
import { useFieldState } from '@/features/app/components/form/useFieldState'

/**
 * A record's Enabled switch, beside its heading. It has no room for a message
 * under it, so its error is a toast (one per switch: a new error replaces it).
 */
const props = defineProps<{
  id: string
  label: string
  /** The field's key: inside a form, its message comes from the form's checks. */
  name?: string
  error?: string
}>()
const enabled = defineModel<boolean>({ required: true })

const { error } = useFieldState(props)

watch(error, (message) => {
  if (message) bus.emit('notify', { severity: 'danger', message: text(message), id: props.id })
})
</script>

<template>
  <v-switch
    :id="id"
    v-model="enabled"
    :label="label"
    :error="!!error"
    :aria-invalid="error ? 'true' : undefined"
    class="flex-grow-0"
    hide-details
    role="switch"
  />
</template>
