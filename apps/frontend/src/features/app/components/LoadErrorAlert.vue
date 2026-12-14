<script setup lang="ts">
import { BButton } from 'bootstrap-vue-next'

/**
 * Danger alert for a failed load, with a Retry button. Place it inside a
 * `role="alert"` region so the message is announced when it appears.
 */
defineProps<{ message: string; retryLabel?: string }>()
const emit = defineEmits<{ retry: [] }>()
</script>

<template>
  <div class="alert alert-danger d-flex align-items-center justify-content-between gap-3">
    <span>{{ message }}</span>
    <BButton
      variant="outline-danger"
      size="sm"
      @click="emit('retry')"
    >
      {{ retryLabel ?? $t('common.retry') }}
    </BButton>
  </div>
</template>
