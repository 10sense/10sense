<script setup lang="ts">
import { onMounted } from 'vue'
import DeniedNotice from '@/features/app/components/DeniedNotice.vue'
import { reportingPaths } from '../paths'
import { useInsightStore } from '../stores/insight'
import SourceGate from './SourceGate.vue'

/** Insight has no data unless NetFlow collects it on the firewall itself. */
const store = useInsightStore()
defineSlots<{ default(): unknown }>()
onMounted(() => void store.source.load())
</script>

<template>
  <DeniedNotice
    v-if="store.source.denied"
    :error="store.source.error"
  />
  <!-- The choices of the interface filter: one notice for both, as they say the same. -->
  <DeniedNotice
    v-else-if="store.active.denied"
    :error="store.active.error"
  />
  <SourceGate
    :is-on="store.source.data?.isCollecting"
    :text="$t('reporting.insight.off.text')"
    :action-label="$t('reporting.insight.off.action')"
    :action-to="reportingPaths.netflowCapture"
  >
    <slot />
  </SourceGate>
</template>
