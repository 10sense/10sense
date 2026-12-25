<script setup lang="ts">
import { addressContext } from '@/features/app/addressContext'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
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
        class="text-medium-emphasis"
      >
        {{ $t('tools.trace.running') }}
      </p>
      <template v-else-if="result">
        <v-alert
          v-if="result.error"
          color="warning"
          role="none"
          class="mb-3"
        >
          {{ result.error }}
        </v-alert>
        <p
          v-if="result.notice"
          class="text-medium-emphasis text-body-small text-pre-line"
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
        <th scope="col">{{ $t('tools.trace.columns.hop') }}</th>
        <th scope="col">{{ $t('tools.trace.columns.as') }}</th>
        <th scope="col">{{ $t('tools.trace.columns.host') }}</th>
        <th scope="col">{{ $t('tools.trace.columns.address') }}</th>
        <th scope="col">{{ $t('tools.trace.columns.probes') }}</th>
      </template>
      <template #row="{ row }">
        <th scope="row">{{ row.ttl }}</th>
        <td>{{ row.AS }}</td>
        <td class="text-break">
          <IpAddressLabel
            v-if="row.host"
            :address="row.host"
            :context="{ name: 'address' }"
          />
        </td>
        <td class="text-break">
          <IpAddressLabel
            v-if="row.address"
            :address="row.address"
            :context="addressContext('address', { hostname: row.host })"
          />
        </td>
        <td class="text-mono">{{ row.probes }}</td>
      </template>
    </ListTable>
  </div>
</template>
