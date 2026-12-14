<script setup lang="ts">
import { useMessage } from '@/lib/useMessage'
import type { RowStatus } from './status'

/** Coloured dot with the status as tooltip and as text for screen readers. */
defineProps<{ status: RowStatus }>()
const { render } = useMessage()
</script>

<template>
  <span
    class="status-dot"
    :class="`status-${status.severity}`"
    :title="render(status.label)"
    aria-hidden="true"
  /><span class="visually-hidden">{{
    $t('app.status_dot.label', { status: render(status.label) })
  }}</span>
</template>

<style scoped>
.status-dot {
  display: inline-block;
  flex: none;
  width: 0.6rem;
  height: 0.6rem;
  margin-right: 0.5rem;
  border-radius: 50%;
  vertical-align: middle;
}
.status-success {
  background: var(--bs-success);
}
.status-warning {
  background: var(--bs-warning);
}
.status-danger {
  background: var(--bs-danger);
}
.status-secondary {
  background: var(--bs-secondary);
}
</style>
