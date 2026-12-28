<script setup lang="ts">
import WidgetFrame from '../components/WidgetFrame.vue'
import { useWidgetPoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'
import { formatMegabytes, loadSwap } from './data'
import UsageGauge from './UsageGauge.vue'

/** Swap.js: swap in use, all devices together. */
defineProps<WidgetProps>()

const { data, error } = useWidgetPoll(loadSwap, 60)
</script>

<template>
  <WidgetFrame
    :error="error"
    :loaded="data !== null"
  >
    <UsageGauge
      v-if="data && data.total > 0"
      :label="$t('dashboard.swap.title')"
      :parts="[{ label: $t('dashboard.gauge.used'), value: data.used }]"
      :total="data.total"
      :format="formatMegabytes"
    />
    <p
      v-else
      class="mb-0"
    >
      {{ $t('dashboard.swap.none') }}
    </p>
  </WidgetFrame>
</template>
