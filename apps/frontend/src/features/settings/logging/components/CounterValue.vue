<script setup lang="ts">
import type { CounterValue } from '../stores/statistics'
import { formatCounter } from './formatCounter'

/** A counter's value, or a dash with a text for screen readers when the object has none. */
defineProps<{ value: CounterValue | undefined }>()
</script>

<template>
  <template v-if="value !== undefined">{{ formatCounter(value) }}</template>
  <template v-else>
    <span aria-hidden="true">–</span>
    <span class="d-sr-only">{{ $t('settings.logging.statistics.missing') }}</span>
  </template>
</template>
