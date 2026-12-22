<script setup lang="ts">
import { formatNumber } from '@/lib/format'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useWidgetPoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'
import { loadFirewallStates } from './data'
import UsageGauge from './UsageGauge.vue'

/** FirewallStates.js: pf's states, of the limit. */
defineProps<WidgetProps>()

const { data, error } = useWidgetPoll(loadFirewallStates, 60)
</script>

<template>
  <WidgetFrame
    :error="error"
    :loaded="data !== null"
  >
    <UsageGauge
      v-if="data"
      :label="$t('dashboard.firewall_states.title')"
      :parts="[{ label: $t('dashboard.gauge.used'), value: data.used }]"
      :total="data.total"
      :format="formatNumber"
    />
  </WidgetFrame>
</template>
