<script setup lang="ts">
/**
 * Explicit "saved, not applied" state for settings that need a reconfigure.
 * When applying failed, the bar turns red and says why; Apply stays, to retry.
 */
defineProps<{
  pending: boolean
  applying?: boolean
  /** Why applying failed, as text; the firewall's own message included. */
  error?: string
}>()
const emit = defineEmits<{ apply: [] }>()
</script>

<template>
  <div role="status">
    <!-- Inside the status region: `role="none"` in place of v-alert's own. -->
    <v-alert
      v-if="pending || error"
      :color="error ? 'error' : 'warning'"
      role="none"
    >
      <div class="d-flex align-center justify-space-between ga-3">
        <span
          ><strong>{{ $t('app.pending.title') }}</strong>
          {{ error || $t('app.pending.hint') }}</span
        >
        <v-btn
          color="primary"
          variant="flat"
          size="small"
          :disabled="applying"
          @click="emit('apply')"
        >
          {{ $t('app.pending.apply') }}
        </v-btn>
      </div>
    </v-alert>
  </div>
</template>
