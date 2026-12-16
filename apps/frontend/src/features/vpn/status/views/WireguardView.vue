<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import type { DataColumn } from '@/features/app/components/table/useColumns'
import { formatBytes, formatDateTime } from '@/lib/format'
import VpnPage from '../../components/VpnPage.vue'
import { editPath, vpnPaths } from '../../paths'
import { useWireguardStatusStore, type WireguardEntry } from '../stores/wireguard'

/** WireGuard's instances, each heading its peers: bounded by the configuration, so unpaged. */
const { list } = useWireguardStatusStore()
onMounted(() => void list.load())
const { t } = useTranslation()

const bytes = (value: number | null) => (value === null ? '–' : formatBytes(value))
const byNumber = (a: number | null, b: number | null) => (a ?? -1) - (b ?? -1)
const to = (entry: WireguardEntry) =>
  editPath(vpnPaths.statusWireguard, encodeURIComponent(entry.id))

const headers = computed((): DataColumn<WireguardEntry>[] => [
  { key: 'name', title: t('vpn.status.wireguard.fields.name'), rowHeader: true },
  { key: 'device', title: t('vpn.status.wireguard.fields.device') },
  {
    key: 'handshake',
    title: t('vpn.status.wireguard.fields.age'),
    value: (entry) =>
      entry.kind === 'instance'
        ? '–'
        : entry.handshake === null
          ? t('vpn.status.wireguard.never')
          : formatDateTime(entry.handshake),
    sortRaw: (a, b) => byNumber(a.handshake, b.handshake),
  },
  {
    key: 'endpoint',
    title: t('vpn.status.wireguard.fields.endpoint'),
    value: (entry) => entry.endpoint || '–',
    cellProps: { class: 'text-mono' },
  },
  {
    key: 'sent',
    title: t('vpn.status.wireguard.fields.sent'),
    value: (entry) => bytes(entry.sent),
    sortRaw: (a, b) => byNumber(a.sent, b.sent),
  },
  {
    key: 'received',
    title: t('vpn.status.wireguard.fields.received'),
    value: (entry) => bytes(entry.received),
    sortRaw: (a, b) => byNumber(a.received, b.received),
  },
])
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
      <DataTable
        :headers="headers"
        :items="list.rows"
        item-value="id"
        :caption="$t('vpn.status.wireguard.caption', { title: $t('vpn.status.title') })"
        :to="to"
        :loading="list.loading"
        group-by="device"
        :group-head="(entry) => entry.kind === 'instance'"
        :group-label="
          (head, device) => $t('vpn.wireguard.peers_of', { name: head?.name ?? device })
        "
        virtual
      >
        <template #item.name="{ item: entry, to: link }">
          <span class="text-no-wrap">
            <StatusDot :status="entry.status" />
            <RowLink
              :to="link"
              :class="{ 'font-weight-bold': entry.kind === 'instance' }"
              >{{ entry.name }}</RowLink
            >
          </span>
        </template>
      </DataTable>
    </TableContainer>
  </VpnPage>
</template>
