<script setup lang="ts">
import { BTd, BTh } from 'bootstrap-vue-next'
import ListTable from '@/features/app/components/table/ListTable.vue'
import type { TraceSlice } from '../stores/toolsStore'

/** Progress, notices and the hop table of a trace route run. */
defineProps<{ running: boolean; result: TraceSlice['result'] }>()
</script>

<template>
  <div>
    <div role="status">
      <p
        v-if="running"
        class="text-body-secondary"
      >
        {{ $t('tools.trace.running') }}
      </p>
      <template v-else-if="result">
        <p
          v-if="result.error"
          class="alert alert-warning"
        >
          {{ result.error }}
        </p>
        <p
          v-if="result.notice"
          class="text-body-secondary small notice"
        >
          {{ result.notice }}
        </p>
      </template>
    </div>

    <ListTable
      v-if="result"
      :caption="$t('tools.trace.caption')"
      :rows="result.hops"
      :row-key="(h) => `${h.ttl}/${h.address}`"
      :empty-text="$t('tools.trace.empty')"
    >
      <template #header>
        <BTh scope="col">{{ $t('tools.trace.columns.hop') }}</BTh>
        <BTh scope="col">{{ $t('tools.trace.columns.as') }}</BTh>
        <BTh scope="col">{{ $t('tools.trace.columns.host') }}</BTh>
        <BTh scope="col">{{ $t('tools.trace.columns.address') }}</BTh>
        <BTh scope="col">{{ $t('tools.trace.columns.probes') }}</BTh>
      </template>
      <template #row="{ row }">
        <BTh scope="row">{{ row.ttl }}</BTh>
        <BTd>{{ row.AS }}</BTd>
        <BTd class="text-break">{{ row.host }}</BTd>
        <BTd class="font-monospace text-break">{{ row.address }}</BTd>
        <BTd class="font-monospace">{{ row.probes }}</BTd>
      </template>
    </ListTable>
  </div>
</template>

<style scoped>
.notice {
  white-space: pre-line;
}
</style>
