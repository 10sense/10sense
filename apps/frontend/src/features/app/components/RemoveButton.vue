<script setup lang="ts">
import ConfirmingButton from './ConfirmingButton.vue'

/**
 * "Remove …" link of a detail drawer: a trigger (`label`) and a confirmation
 * (`title`, `message`), all complete strings from the caller. Emits `confirm`
 * once the user proceeds.
 */
defineProps<{ title: string; message: string; label: string; disabled?: boolean }>()
const emit = defineEmits<{ confirm: [] }>()
</script>

<template>
  <ConfirmingButton
    variant="text"
    class="text-danger p-0 text-start"
    :title="title"
    :message="message"
    :disabled="disabled"
    @confirm="emit('confirm')"
  >
    {{ label }}
  </ConfirmingButton>
</template>
