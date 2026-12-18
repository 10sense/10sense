<script setup lang="ts">
import { mdiSync } from '@mdi/js'

/** Reloads what the page shows. An icon only, which spins while loading. */
defineProps<{ loading?: boolean; disabled?: boolean }>()
const emit = defineEmits<{ click: [] }>()
</script>

<template>
  <v-tooltip
    :text="$t('common.refresh')"
    location="top"
  >
    <template #activator="{ props: activator }">
      <v-icon-button
        v-bind="activator"
        :disabled="disabled || loading"
        :aria-label="$t('common.refresh')"
        @click="emit('click')"
        :icon="mdiSync"
        :class="{ spin: loading }"
      />
    </template>
  </v-tooltip>
</template>

<style scoped>
/* v-icon has no spin of its own. */
.spin :deep(.v-icon) {
  animation: spin 1s linear infinite;
}

@media (prefers-reduced-motion: reduce) {
  .spin :deep(.v-icon) {
    animation: none;
  }
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
