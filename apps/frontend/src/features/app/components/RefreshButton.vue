<script setup lang="ts">
import { BButton } from 'bootstrap-vue-next'
import { mdiSync } from '@mdi/js'

/** Reloads what the page shows. An icon only, which spins while loading. */
defineProps<{ loading?: boolean; disabled?: boolean }>()
const emit = defineEmits<{ click: [] }>()
</script>

<template>
  <BButton
    variant="outline-secondary"
    size="sm"
    :disabled="disabled || loading"
    :aria-label="$t('common.refresh')"
    :title="$t('common.refresh')"
    @click="emit('click')"
  >
    <v-icon
      :icon="mdiSync"
      :class="{ spin: loading }"
      aria-hidden="true"
    />
  </BButton>
</template>

<style scoped>
/* v-icon has no spin of its own. */
.spin {
  animation: spin 1s linear infinite;
}

@media (prefers-reduced-motion: reduce) {
  .spin {
    animation: none;
  }
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
