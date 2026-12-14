<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faKey, faPaste } from '@fortawesome/free-solid-svg-icons'
import { BButton, BTd, BTh } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowCard from '@/features/app/components/table/RowCard.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import { useRowCard } from '@/features/app/components/table/useRowCard'
import { msg } from '@shared/i18n/message'
import EnableSwitch from '../../components/EnableSwitch.vue'
import VpnPage from '../../components/VpnPage.vue'
import { createPath, editPath, vpnPaths } from '../../paths'
import PasteInstanceModal from '../components/PasteInstanceModal.vue'
import PeerGeneratorModal from '../components/PeerGeneratorModal.vue'
import { useInstancesStore, type Instance } from '../stores/instances'
import { usePeerGeneratorStore } from '../stores/peerGenerator'
import { usePeersStore, type Peer } from '../stores/peers'
import { useWireguardServiceStore } from '../stores/service'

/** The instances, each with its peers listed under it. */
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
 * A line of the table: an instance, one of its peers, or the note under an
 * instance without any (once the peers have loaded).
 */
type Line =
  | { kind: 'instance'; key: string; instance: Instance }
  | { kind: 'peer'; key: string; peer: Peer }
  | { kind: 'none'; key: string }

const peersLoaded = computed(() => peers.list.empty !== null && !peers.list.error)
const lines = computed<Line[]>(() =>
  instances.list.rows.flatMap((instance): Line[] => {
    const own = peers.peersOf(instance.id)
    return [
      { kind: 'instance', key: instance.id, instance },
      ...own.map((peer): Line => ({ kind: 'peer', key: `${instance.id}/${peer.id}`, peer })),
      ...(own.length === 0 && peersLoaded.value
        ? [{ kind: 'none', key: `${instance.id}/none` } as const]
        : []),
    ]
  })
)

const lineTo = (line: Line) =>
  line.kind === 'instance'
    ? editPath(vpnPaths.wireguardInstances, line.instance.id)
    : line.kind === 'peer'
      ? `${vpnPaths.wireguardInstancePeers}/${line.peer.id}`
      : undefined
const currentId = computed(() => {
  const id = route.params.id ?? route.params.peerId
  return typeof id === 'string' ? id : null
})
const lineId = (line: Line) =>
  line.kind === 'instance' ? line.instance.id : line.kind === 'peer' ? line.peer.id : null

const status = (enabled: boolean) =>
  enabled
    ? { severity: 'success' as const, label: msg('vpn.record_list.status.enabled') }
    : { severity: 'secondary' as const, label: msg('vpn.record_list.status.disabled') }

/** The details of a line, in its row card. */
function details(line: Line): [string, string[]][] {
  if (line.kind === 'instance') {
    const { instance } = line
    return [
      [t('vpn.record_list.details.device'), [instance.device]],
      [t('vpn.record_list.details.tunnel_address'), instance.tunnelAddresses],
      [t('vpn.record_list.details.listen_port'), [instance.port]],
      [t('vpn.record_list.details.mtu'), [instance.mtu]],
      [t('vpn.record_list.details.dns'), instance.dns],
      [t('vpn.record_list.details.public_key'), [instance.pubkey]],
    ]
  }
  if (line.kind === 'peer') {
    const { peer } = line
    return [
      [t('vpn.record_list.details.instances'), [peer.instanceNames]],
      [t('vpn.record_list.details.allowed_ips'), peer.allowedIps],
      [t('vpn.record_list.details.endpoint_address'), [peer.endpointAddress]],
      [t('vpn.record_list.details.endpoint_port'), [peer.endpointPort]],
      [t('vpn.record_list.details.keepalive'), [peer.keepalive]],
      [t('vpn.record_list.details.public_key'), [peer.pubkey]],
    ]
  }
  return []
}
const card = useRowCard(
  (line: Line) => line.key,
  () => lines.value
)
const cardName = (line: Line) =>
  line.kind === 'instance' ? line.instance.name : line.kind === 'peer' ? line.peer.name : ''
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
      <ListTable
        :caption="$t('vpn.wireguard_instance.caption', { title: $t('vpn.wireguard.title') })"
        :rows="lines"
        :row-key="(line) => line.key"
        :to="lineTo"
        :is-current="(line) => lineId(line) !== null && lineId(line) === currentId"
        :row-attrs="(line) => (line.kind === 'none' ? {} : card.rowAttrs(line))"
        :loading="instances.list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('vpn.wireguard_instance.columns.name') }}</BTh>
          <BTh scope="col">{{ $t('vpn.wireguard_instance.columns.interface') }}</BTh>
          <BTh scope="col">{{ $t('vpn.wireguard_instance.columns.tunneladdress') }}</BTh>
          <BTh scope="col">{{ $t('vpn.wireguard_instance.columns.port') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <template v-if="row.kind === 'instance'">
            <BTh
              scope="row"
              class="text-nowrap"
            >
              <StatusDot :status="status(row.instance.enabled)" />
              <RowLink
                :to="to"
                :aria-describedby="card.describedBy(row)"
              >
                {{ row.instance.name }}
              </RowLink>
            </BTh>
            <BTd>{{ row.instance.device }}</BTd>
            <BTd>
              <div
                v-for="address in row.instance.tunnelAddresses"
                :key="address"
              >
                {{ address }}
              </div>
            </BTd>
            <BTd>{{ row.instance.port }}</BTd>
          </template>
          <template v-else-if="row.kind === 'peer'">
            <BTh
              scope="row"
              class="text-nowrap ps-4 fw-normal"
            >
              <StatusDot :status="status(row.peer.enabled)" />
              <RowLink
                :to="to"
                :aria-describedby="card.describedBy(row)"
              >
                {{ row.peer.name }}
              </RowLink>
              <span
                v-if="row.peer.keyStored"
                class="ms-2 text-body-secondary"
                :title="$t('vpn.record_list.key_stored')"
              >
                <FontAwesomeIcon
                  :icon="faKey"
                  aria-hidden="true"
                />
                <span class="visually-hidden">{{ $t('vpn.record_list.key_stored_hidden') }}</span>
              </span>
            </BTh>
            <BTd />
            <BTd>
              <div
                v-for="address in row.peer.allowedIps"
                :key="address"
              >
                {{ address }}
              </div>
            </BTd>
            <BTd>{{ row.peer.endpointPort }}</BTd>
          </template>
          <BTd
            v-else
            colspan="4"
            class="ps-4 small text-body-secondary"
          >
            {{ $t('vpn.wireguard_instance.no_peers') }}
          </BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(vpnPaths.wireguardInstances)">
          {{ $t('vpn.wireguard_instance.add') }}
        </AddButton>
      </template>
      <template #actions>
        <BButton
          variant="outline-secondary"
          size="sm"
          @click="pasting = true"
        >
          <FontAwesomeIcon
            :icon="faPaste"
            class="me-2"
            aria-hidden="true"
          />
          {{ $t('vpn.paste.open') }}
        </BButton>
      </template>
    </TableContainer>
    <RowCard
      v-slot="{ row }"
      :card="card"
    >
      <p class="fw-semibold mb-0">{{ cardName(row) }}</p>
      <hr class="my-2" />
      <dl class="row g-1 mb-0">
        <template
          v-for="[label, values] in details(row)"
          :key="label"
        >
          <dt class="col-5 fw-normal text-body-secondary">{{ label }}</dt>
          <dd class="col-7 mb-0 text-break">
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
