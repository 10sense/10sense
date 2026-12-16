<script setup lang="ts">
/**
 * Danger alert for a failed load, with a Retry button. Place it inside a
 * `role="alert"` region so the message is announced when it appears: it is not
 * an alert itself, which would nest one in the other.
 */
defineProps<{ message: string; retryLabel?: string }>()
const emit = defineEmits<{ retry: [] }>()
</script>

<template>
  <v-alert
    color="error"
    role="none"
  >
    <div class="d-flex align-center justify-space-between ga-3">
      <span>{{ message }}</span>
      <v-btn
        color="error"
        variant="outlined"
        size="small"
        @click="emit('retry')"
      >
        {{ retryLabel ?? $t('common.retry') }}
      </v-btn>
    </div>
  </v-alert>
</template>
