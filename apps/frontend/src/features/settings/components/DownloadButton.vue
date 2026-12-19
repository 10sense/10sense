<script setup lang="ts">
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'

/** Downloads a file. The slot is its label. */
defineProps<{ loading?: boolean; disabled?: boolean }>()
const emit = defineEmits<{ click: [] }>()
defineSlots<{ default(): unknown }>()
</script>

<template>
  <ConfirmingButton
    variant="outlined"
    size="small"
    :loading="loading"
    :disabled="disabled"
    @confirm="emit('click')"
  >
    <slot />
  </ConfirmingButton>
</template>
