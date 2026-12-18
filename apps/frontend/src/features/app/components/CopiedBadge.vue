<script setup lang="ts">
import type { CopyResult } from '@/lib/clipboard'
import { COPY_SHOWN } from '../composables/useCopy'

/**
 * "Copied", or that it failed, fading in and out over what was clicked. It
 * stands at the left of its positioned parent, which can move it. For the eyes
 * only: the parent announces `result.message`.
 */
defineProps<{ result: CopyResult }>()
</script>

<template>
  <span
    class="copied-badge rounded px-2 py-1 text-label-small font-weight-bold"
    :class="result.copied ? 'bg-success' : 'bg-error'"
    :style="{ animationDuration: `${COPY_SHOWN}ms` }"
    aria-hidden="true"
    >{{ result.copied ? $t('app.clipboard.copied_short') : $t('app.clipboard.failed_short') }}</span
  >
</template>

<style scoped>
.copied-badge {
  position: absolute;
  top: 50%;
  left: 0;
  z-index: 1;
  transform: translateY(-50%);
  white-space: nowrap;
  animation: fade-in-out linear forwards;
}
/* In over 500 ms of the 2 s; out over the last 800 ms. */
@keyframes fade-in-out {
  0% {
    opacity: 0;
  }
  25%,
  60% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}
</style>
