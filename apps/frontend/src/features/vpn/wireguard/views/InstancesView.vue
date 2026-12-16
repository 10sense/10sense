<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import RowCard from '@/features/app/components/table/RowCard.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import type { DataColumn } from '@/features/app/components/table/useColumns'
import { useRowCard } from '@/features/app/components/table/useRowCard'
import EnableSwitch from '../../components/EnableSwitch.vue'
import VpnPage from '../../components/VpnPage.vue'
import { createPath, editPath, vpnPaths } from '../../paths'
import PasteInstanceModal from '../components/PasteInstanceModal.vue'
import PeerGeneratorModal from '../components/PeerGeneratorModal.vue'
import { useInstancesStore, type Instance } from '../stores/instances'
import { usePeerGeneratorStore } from '../stores/peerGenerator'
import { usePeersStore, type Peer } from '../stores/peers'
import { useWireguardServiceStore } from '../stores/service'
import { mdiContentPaste, mdiKey } from '@mdi/js'

/** The instances, each heading its peers. */
const { t } = useTranslation()
const route = useRoute()
const instances = useInstancesStore()
const peers = usePeersStore()
const service = useWireguardServiceStore()
const generator = usePeerGeneratorStore()

/** Both lists: the instances, and the peers listed under them. */
const load = () => Promise.all([instances.list.load(), peers.list.load()])
onMounted(() => void load())
onUnmounted(() => generator.closeGenerator())

const pasting = ref(false)

/**
 * A line of the table: an instance, heading its group, or one of its peers
 * (a peer of several instances is in each one's group).
 */
interface Line {
  key: string
  /** The instance's place in the list: the groups keep the list's order. */
  group: number
  kind: 'instance' | 'peer'
  id: string
  name: string
  enabled: boolean
  device: string
  /** An instance's tunnel addresses; a peer's allowed IPs. */
  addresses: string[]
  /** An instance's listen port; a peer's endpoint port. */
  port: string
  keyStored: boolean
  record: { kind: 'instance'; instance: Instance } | { kind: 'peer'; peer: Peer }
}

const peersLoaded = computed(() => peers.list.empty !== null && !peers.list.error)
const lines = computed<Line[]>(() =>
  instances.list.rows.flatMap((instance, group): Line[] => [
    {
      key: instance.id,
      group,
      kind: 'instance',
      id: instance.id,
      name: instance.name,
      enabled: instance.enabled,
      device: instance.device,
      addresses: instance.tunnelAddresses,
      port: instance.port,
      keyStored: false,
      record: { kind: 'instance', instance },
    },
    ...peers.peersOf(instance.id).map(
      (peer): Line => ({
        key: `${instance.id}/${peer.id}`,
        group,
        kind: 'peer',
        id: peer.id,
        name: peer.name,
        enabled: peer.enabled,
        device: '',
        addresses: peer.allowedIps,
        port: peer.endpointPort,
        keyStored: peer.keyStored,
        record: { kind: 'peer', peer },
      })
    ),
  ])
)

const headers = computed((): DataColumn<Line>[] => [
  { key: 'name', title: t('vpn.wireguard_instance.columns.name'), rowHeader: true },
  { key: 'device', title: t('vpn.wireguard_instance.columns.interface') },
  {
    key: 'addresses',
    title: t('vpn.wireguard_instance.columns.tunneladdress'),
    sortRaw: (a, b) => (a.addresses[0] ?? '').localeCompare(b.addresses[0] ?? ''),
  },
  { key: 'port', title: t('vpn.wireguard_instance.columns.port') },
])

const lineTo = (line: Line) =>
  line.kind === 'instance'
    ? editPath(vpnPaths.wireguardInstances, line.id)
    : `${vpnPaths.wireguardInstancePeers}/${line.id}`
const currentId = computed(() => {
  const id = route.params.id ?? route.params.peerId
  return typeof id === 'string' ? id : null
})

/** The details of a line, in its row card. */
function details({ record }: Line): [string, string[]][] {
  if (record.kind === 'instance') {
    const { instance } = record
    return [
      [t('vpn.record_list.details.device'), [instance.device]],
      [t('vpn.record_list.details.tunnel_address'), instance.tunnelAddresses],
      [t('vpn.record_list.details.listen_port'), [instance.port]],
      [t('vpn.record_list.details.mtu'), [instance.mtu]],
      [t('vpn.record_list.details.dns'), instance.dns],
      [t('vpn.record_list.details.public_key'), [instance.pubkey]],
    ]
  }
  const { peer } = record
  return [
    [t('vpn.record_list.details.instances'), [peer.instanceNames]],
    [t('vpn.record_list.details.allowed_ips'), peer.allowedIps],
    [t('vpn.record_list.details.endpoint_address'), [peer.endpointAddress]],
    [t('vpn.record_list.details.endpoint_port'), [peer.endpointPort]],
    [t('vpn.record_list.details.keepalive'), [peer.keepalive]],
    [t('vpn.record_list.details.public_key'), [peer.pubkey]],
  ]
}
const card = useRowCard(
  (line: Line) => line.key,
  () => lines.value
)
</script>

<template>
  <VpnPage
    page="wireguard"
    :error="instances.list.error ?? peers.list.error"
    :retry="load"
    :apply="service.apply"
  >
    <template #actions>
      <EnableSwitch
        id="wireguard-enabled"
        :slice="service.enabled"
        :label="$t('vpn.service.enable_wireguard')"
      />
    </template>

    <TableContainer :empty="instances.list.empty">
      <template #empty>{{ $t('vpn.wireguard_instance.empty') }}</template>
      <DataTable
        :headers="headers"
        :items="lines"
        item-value="key"
        :caption="$t('vpn.wireguard_instance.caption', { title: $t('vpn.wireguard.title') })"
        :to="lineTo"
        :is-current="(line) => line.id === currentId"
        :row-attrs="card.rowAttrs"
        :row-enabled="(line) => line.enabled"
        :loading="instances.list.loading"
        group-by="group"
        :group-head="(line) => line.kind === 'instance'"
        :group-label="(head) => $t('vpn.wireguard.peers_of', { name: head?.name ?? '' })"
        virtual
      >
        <template #item.name="{ item: line, to }">
          <span class="text-no-wrap">
            <RowLink
              :to="to"
              :enabled="line.enabled"
              :aria-describedby="card.describedBy(line)"
            >
              {{ line.name }}
            </RowLink>
            <span
              v-if="line.keyStored"
              class="ms-2 text-medium-emphasis"
              :title="$t('vpn.record_list.key_stored')"
            >
              <v-icon
                :icon="mdiKey"
                aria-hidden="true"
              />
              <span class="d-sr-only">{{ $t('vpn.record_list.key_stored_hidden') }}</span>
            </span>
          </span>
        </template>
        <template #item.addresses="{ item: line }">
          <div
            v-for="address in line.addresses"
            :key="address"
          >
            {{ address }}
          </div>
        </template>
        <template #group-empty>
          <span
            v-if="peersLoaded"
            class="text-body-small text-medium-emphasis"
          >
            {{ $t('vpn.wireguard_instance.no_peers') }}
          </span>
        </template>
      </DataTable>
      <template #add>
        <AddButton :to="createPath(vpnPaths.wireguardInstances)">
          {{ $t('vpn.wireguard_instance.add') }}
        </AddButton>
      </template>
      <template #actions>
        <v-btn
          variant="outlined"
          :prepend-icon="mdiContentPaste"
          @click="pasting = true"
        >
          {{ $t('vpn.paste.open') }}
        </v-btn>
      </template>
    </TableContainer>
    <RowCard
      v-slot="{ row }"
      :card="card"
    >
      <p class="font-weight-semibold mb-0">{{ row.name }}</p>
      <hr class="my-2" />
      <dl class="dl-grid">
        <template
          v-for="[label, values] in details(row)"
          :key="label"
        >
          <dt class="font-weight-regular text-medium-emphasis">{{ label }}</dt>
          <dd class="text-break">
            <div
              v-for="(value, i) in values.length > 0 ? values : ['–']"
              :key="i"
            >
              {{ value || '–' }}
            </div>
          </dd>
        </template>
      </dl>
    </RowCard>

    <PeerGeneratorModal />
    <PasteInstanceModal v-model="pasting" />
  </VpnPage>
</template>
