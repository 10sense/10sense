<script setup lang="ts">
import { BButton } from 'bootstrap-vue-next'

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
    <div
      v-if="pending || error"
      class="alert d-flex align-items-center justify-content-between gap-3"
      :class="error ? 'alert-danger' : 'alert-warning'"
    >
      <span
        ><strong>{{ $t('app.pending.title') }}</strong> {{ error || $t('app.pending.hint') }}</span
      >
      <BButton
        variant="primary"
        size="sm"
        :disabled="applying"
        @click="emit('apply')"
      >
        {{ $t('app.pending.apply') }}
      </BButton>
    </div>
  </div>
</template>
