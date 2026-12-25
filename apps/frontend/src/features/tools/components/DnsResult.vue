<script setup lang="ts">
import { addressContext } from '@/features/app/addressContext'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import { isIp } from '@/features/app/validation/net'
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
        class="text-medium-emphasis"
      >
        {{ $t('tools.dns.running') }}
      </p>
      <v-alert
        v-else-if="result?.error"
        color="warning"
        role="none"
        class="text-break mb-3"
      >
        {{ result.error }}
      </v-alert>
    </div>

    <ListTable
      v-if="result && !result.error"
      :caption="$t('tools.dns.caption')"
      :rows="result.records"
      :row-key="key"
      :empty-text="$t('tools.dns.empty')"
    >
      <template #header>
        <th scope="col">{{ $t('tools.dns.columns.type') }}</th>
        <th scope="col">{{ $t('tools.dns.columns.name') }}</th>
        <th scope="col">{{ $t('tools.dns.columns.ttl') }}</th>
        <th scope="col">{{ $t('tools.dns.columns.answer') }}</th>
        <th scope="col">{{ $t('tools.dns.columns.server') }}</th>
        <th scope="col">{{ $t('tools.dns.columns.query_time') }}</th>
      </template>
      <template #row="{ row }">
        <th scope="row">{{ row.type }}</th>
        <td class="text-break">{{ row.name }}</td>
        <td>{{ row.ttl }}</td>
        <td class="text-mono text-break">
          <IpAddressLabel
            v-if="isIp(row.data)"
            :address="row.data"
            :context="addressContext('address', { hostname: row.name })"
          /><template v-else>{{ row.data }}</template>
        </td>
        <td>
          <IpAddressLabel
            v-if="row.server"
            :address="row.server"
            :context="{ name: 'address' }"
          />
        </td>
        <td class="text-no-wrap">{{ row.queryTime }}</td>
      </template>
    </ListTable>
  </div>
</template>
