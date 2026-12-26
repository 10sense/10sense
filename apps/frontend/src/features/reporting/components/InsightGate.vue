<script setup lang="ts">
import { onMounted } from 'vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import { reportingPaths } from '../paths'
import { useInsightStore } from '../stores/insight'
import SourceGate from './SourceGate.vue'

/** Insight has no data unless NetFlow collects it on the firewall itself. */
const store = useInsightStore()
defineSlots<{ default(): unknown }>()
onMounted(() => void store.source.load())
</script>

<template>
  <LoadErrorNotice
    v-if="store.source.error"
    :error="store.source.error"
  />
  <SourceGate
    :is-on="store.source.error ? undefined : store.source.data?.isCollecting"
    :text="$t('reporting.insight.off.text')"
    :action-label="$t('reporting.insight.off.action')"
    :action-to="reportingPaths.netflowCapture"
  >
    <slot />
  </SourceGate>
</template>
