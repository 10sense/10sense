<script setup lang="ts">
import { BTd, BTh } from 'bootstrap-vue-next'
import ListTable from '@/features/app/components/table/ListTable.vue'
import type { DnsRecord, DnsSlice } from '../stores/toolsStore'

/** Progress, the failure and the record table of a DNS lookup. */
defineProps<{ running: boolean; result: DnsSlice['result'] }>()

const key = (r: DnsRecord) => `${r.type}/${r.name}/${r.data}`
</script>

<template>
  <div>
    <div role="status">
      <p
        v-if="running"
        class="text-body-secondary"
      >
        {{ $t('tools.dns.running') }}
      </p>
      <p
        v-else-if="result?.error"
        class="alert alert-warning text-break"
      >
        {{ result.error }}
      </p>
    </div>

    <ListTable
      v-if="result && !result.error"
      :caption="$t('tools.dns.caption')"
      :rows="result.records"
      :row-key="key"
      :empty-text="$t('tools.dns.empty')"
    >
      <template #header>
        <BTh scope="col">{{ $t('tools.dns.columns.type') }}</BTh>
        <BTh scope="col">{{ $t('tools.dns.columns.name') }}</BTh>
        <BTh scope="col">{{ $t('tools.dns.columns.ttl') }}</BTh>
        <BTh scope="col">{{ $t('tools.dns.columns.answer') }}</BTh>
        <BTh scope="col">{{ $t('tools.dns.columns.server') }}</BTh>
        <BTh scope="col">{{ $t('tools.dns.columns.query_time') }}</BTh>
      </template>
      <template #row="{ row }">
        <BTh scope="row">{{ row.type }}</BTh>
        <BTd class="text-break">{{ row.name }}</BTd>
        <BTd>{{ row.ttl }}</BTd>
        <BTd class="font-monospace text-break">{{ row.data }}</BTd>
        <BTd class="font-monospace">{{ row.server }}</BTd>
        <BTd class="text-nowrap">{{ row.queryTime }}</BTd>
      </template>
    </ListTable>
  </div>
</template>
