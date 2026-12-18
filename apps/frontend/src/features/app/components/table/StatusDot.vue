<script setup lang="ts">
import { useMessage } from '@/lib/useMessage'
import type { RowStatus } from './status'

/** Coloured dot with the status as tooltip and as text for screen readers. */
defineProps<{ status: RowStatus }>()
const { render } = useMessage()

/** A severity's colour; a secondary one is grey. */
const COLORS = {
  success: 'success',
  warning: 'warning',
  danger: 'error',
  secondary: 'grey',
} as const
</script>

<template>
  <v-sheet
    tag="span"
    class="status-dot d-inline-block flex-grow-0 rounded-circle align-baseline me-2"
    :color="COLORS[status.severity]"
    width="0.6rem"
    height="0.6rem"
    :title="render(status.label)"
    aria-hidden="true"
  /><span class="d-sr-only">{{
    $t('app.status_dot.label', { status: render(status.label) })
  }}</span>
</template>
