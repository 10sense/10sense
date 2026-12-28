<script setup lang="ts">
import WidgetFrame from '../components/WidgetFrame.vue'
import { useWidgetPoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'
import { formatMegabytes, loadMemory } from './data'
import UsageGauge from './UsageGauge.vue'

/** Memory.js: memory in use, ZFS's cache (ARC) apart, as it counts as used. */
defineProps<WidgetProps>()

const { data, error } = useWidgetPoll(loadMemory, 60)
</script>

<template>
  <WidgetFrame
    :error="error"
    :loaded="data !== null"
  >
    <UsageGauge
      v-if="data"
      :label="$t('dashboard.memory.title')"
      :parts="[
        { label: $t('dashboard.gauge.used'), value: data.used - data.arc },
        { label: $t('dashboard.memory.arc'), value: data.arc },
      ]"
      :total="data.total"
      :format="formatMegabytes"
    />
  </WidgetFrame>
</template>
