<script setup lang="ts">
import { onMounted } from 'vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import { reportingPaths } from '../paths'
import { useUnboundOverviewStore } from '../stores/unboundOverview'
import SourceGate from './SourceGate.vue'

/** There is nothing to show unless Unbound keeps statistics. */
const store = useUnboundOverviewStore()
defineSlots<{ default(): unknown }>()
onMounted(() => void store.enabled.load())
</script>

<template>
  <LoadErrorNotice
    v-if="store.enabled.error"
    :error="store.enabled.error"
  />
  <SourceGate
    :is-on="store.enabled.error ? undefined : (store.enabled.data ?? undefined)"
    :text="$t('reporting.unbound.off.text')"
    :action-label="$t('reporting.unbound.off.action')"
    :action-to="reportingPaths.unboundSettings"
  >
    <slot />
  </SourceGate>
</template>
