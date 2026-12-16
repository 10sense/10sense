<script setup lang="ts">
import { onMounted } from 'vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { formatBytes, formatDateTime } from '@/lib/format'
import VpnPage from '../../components/VpnPage.vue'
import { editPath, vpnPaths } from '../../paths'
import { useWireguardStatusStore, type WireguardEntry } from '../stores/wireguard'

/** WireGuard's instances, each followed by its peers: bounded by the configuration. */
const { list } = useWireguardStatusStore()
onMounted(() => void list.load())

const bytes = (value: number | null) => (value === null ? '–' : formatBytes(value))
const to = (entry: WireguardEntry) =>
  editPath(vpnPaths.statusWireguard, encodeURIComponent(entry.id))
</script>

<template>
  <VpnPage
    page="status"
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('vpn.status.wireguard.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        />
      </template>
      <ListTable
        :caption="$t('vpn.status.wireguard.caption', { title: $t('vpn.status.title') })"
        :rows="list.rows"
        :row-key="(entry) => entry.id"
        :to="to"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('vpn.status.wireguard.fields.name') }}</th>
          <th scope="col">{{ $t('vpn.status.wireguard.fields.device') }}</th>
          <th scope="col">{{ $t('vpn.status.wireguard.fields.age') }}</th>
          <th scope="col">{{ $t('vpn.status.wireguard.fields.endpoint') }}</th>
          <th scope="col">{{ $t('vpn.status.wireguard.fields.sent') }}</th>
          <th scope="col">{{ $t('vpn.status.wireguard.fields.received') }}</th>
        </template>
        <template #row="{ row, to: link }">
          <th
            scope="row"
            class="text-no-wrap"
            :class="{ 'ps-4 font-weight-regular': row.kind === 'peer' }"
          >
            <StatusDot :status="row.status" />
            <RowLink :to="link">{{ row.name }}</RowLink>
          </th>
          <td>{{ row.device }}</td>
          <td>
            <template v-if="row.kind === 'instance'">–</template>
            <template v-else-if="row.handshake === null">{{
              $t('vpn.status.wireguard.never')
            }}</template>
            <template v-else>{{ formatDateTime(row.handshake) }}</template>
          </td>
          <td class="text-mono">{{ row.endpoint || '–' }}</td>
          <td>{{ bytes(row.sent) }}</td>
          <td>{{ bytes(row.received) }}</td>
        </template>
      </ListTable>
    </TableContainer>
  </VpnPage>
</template>
