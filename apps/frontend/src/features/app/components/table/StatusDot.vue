<script setup lang="ts">
import { mdiCircle } from '@mdi/js'
import { useMessage } from '@/lib/useMessage'
import { severityColor, type RowStatus } from './status'

/** Coloured dot with the status as tooltip and as text for screen readers. */
defineProps<{ status: RowStatus }>()
const { render } = useMessage()
</script>

<template>
  <v-icon
    class="status-dot me-2"
    :class="{ 'text-disabled': !severityColor(status.severity) }"
    :icon="mdiCircle"
    :color="severityColor(status.severity)"
    size="x-small"
    :title="render(status.label)"
    aria-hidden="true"
  /><span class="d-sr-only">{{
    $t('app.status_dot.label', { status: render(status.label) })
  }}</span>
</template>
