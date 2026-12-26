<script setup lang="ts">
import { onMounted } from 'vue'
import DeniedNotice from '@/features/app/components/DeniedNotice.vue'
import { reportingPaths } from '../paths'
import { useUnboundOverviewStore } from '../stores/unboundOverview'
import SourceGate from './SourceGate.vue'

/** There is nothing to show unless Unbound keeps statistics. */
const store = useUnboundOverviewStore()
defineSlots<{ default(): unknown }>()
onMounted(() => void store.enabled.load())
</script>

<template>
  <DeniedNotice
    v-if="store.enabled.denied"
    :error="store.enabled.error"
  />
  <SourceGate
    :is-on="store.enabled.data ?? undefined"
    :text="$t('reporting.unbound.off.text')"
    :action-label="$t('reporting.unbound.off.action')"
    :action-to="reportingPaths.unboundSettings"
  >
    <slot />
  </SourceGate>
</template>
