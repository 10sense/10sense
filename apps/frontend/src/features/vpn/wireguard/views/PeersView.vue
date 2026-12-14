<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faKey } from '@fortawesome/free-solid-svg-icons'
import { BTd, BTh } from 'bootstrap-vue-next'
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
import PeerGeneratorModal from '../components/PeerGeneratorModal.vue'
import { usePeerGeneratorStore } from '../stores/peerGenerator'
import { usePeersStore, type Peer } from '../stores/peers'
import { useWireguardServiceStore } from '../stores/service'

/** Every peer, with the instances it belongs to. */
const { t } = useTranslation()
const { list } = usePeersStore()
const service = useWireguardServiceStore()
const generator = usePeerGeneratorStore()

onMounted(() => void list.load())
onUnmounted(() => generator.closeGenerator())

const status = (peer: Peer) =>
  peer.enabled
    ? { severity: 'success' as const, label: msg('vpn.record_list.status.enabled') }
    : { severity: 'secondary' as const, label: msg('vpn.record_list.status.disabled') }

/** The details of a peer, in its row card. */
const details = (peer: Peer): [string, string[]][] => [
  [t('vpn.record_list.details.instances'), [peer.instanceNames]],
  [t('vpn.record_list.details.allowed_ips'), peer.allowedIps],
  [t('vpn.record_list.details.endpoint_address'), [peer.endpointAddress]],
  [t('vpn.record_list.details.endpoint_port'), [peer.endpointPort]],
  [t('vpn.record_list.details.keepalive'), [peer.keepalive]],
  [t('vpn.record_list.details.public_key'), [peer.pubkey]],
]
const card = useRowCard(
  (peer: Peer) => peer.id,
  () => list.rows
)
</script>

<template>
  <VpnPage
    page="wireguard"
    :error="list.error"
    :retry="list.load"
    :apply="service.apply"
  >
    <template #actions>
      <EnableSwitch
        id="wireguard-enabled"
        :slice="service.enabled"
        :label="$t('vpn.service.enable_wireguard')"
      />
    </template>

    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('vpn.wireguard_peer.empty') }}</template>
      <ListTable
        :caption="$t('vpn.wireguard_peer.caption', { title: $t('vpn.wireguard.title') })"
        :rows="list.rows"
        :row-key="(peer) => peer.id"
        :to="(peer) => editPath(vpnPaths.wireguardPeers, peer.id)"
        :row-attrs="card.rowAttrs"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('vpn.wireguard_peer.columns.name') }}</BTh>
          <BTh scope="col">{{ $t('vpn.wireguard_peer.columns.servers') }}</BTh>
          <BTh scope="col">{{ $t('vpn.wireguard_peer.columns.tunneladdress') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh
            scope="row"
            class="text-nowrap"
          >
            <StatusDot :status="status(row)" />
            <RowLink
              :to="to"
              :aria-describedby="card.describedBy(row)"
            >
              {{ row.name }}
            </RowLink>
            <span
              v-if="row.keyStored"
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
          <BTd>{{ row.instanceNames }}</BTd>
          <BTd>
            <div
              v-for="address in row.allowedIps"
              :key="address"
            >
              {{ address }}
            </div>
          </BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(vpnPaths.wireguardPeers)">
          {{ $t('vpn.wireguard_peer.add') }}
        </AddButton>
      </template>
    </TableContainer>
    <RowCard
      v-slot="{ row }"
      :card="card"
    >
      <p class="fw-semibold mb-0">{{ row.name }}</p>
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
  </VpnPage>
</template>
