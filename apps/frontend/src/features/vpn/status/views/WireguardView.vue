<script setup lang="ts">
import { onMounted } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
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
          <BTh scope="col">{{ $t('vpn.status.wireguard.fields.name') }}</BTh>
          <BTh scope="col">{{ $t('vpn.status.wireguard.fields.device') }}</BTh>
          <BTh scope="col">{{ $t('vpn.status.wireguard.fields.age') }}</BTh>
          <BTh scope="col">{{ $t('vpn.status.wireguard.fields.endpoint') }}</BTh>
          <BTh scope="col">{{ $t('vpn.status.wireguard.fields.sent') }}</BTh>
          <BTh scope="col">{{ $t('vpn.status.wireguard.fields.received') }}</BTh>
        </template>
        <template #row="{ row, to: link }">
          <BTh
            scope="row"
            class="text-nowrap"
            :class="{ 'ps-4 fw-normal': row.kind === 'peer' }"
          >
            <StatusDot :status="row.status" />
            <RowLink :to="link">{{ row.name }}</RowLink>
          </BTh>
          <BTd>{{ row.device }}</BTd>
          <BTd>
            <template v-if="row.kind === 'instance'">–</template>
            <template v-else-if="row.handshake === null">{{
              $t('vpn.status.wireguard.never')
            }}</template>
            <template v-else>{{ formatDateTime(row.handshake) }}</template>
          </BTd>
          <BTd class="font-monospace">{{ row.endpoint || '–' }}</BTd>
          <BTd>{{ bytes(row.sent) }}</BTd>
          <BTd>{{ bytes(row.received) }}</BTd>
        </template>
      </ListTable>
    </TableContainer>
  </VpnPage>
</template>
