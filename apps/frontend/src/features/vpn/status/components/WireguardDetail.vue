<script setup lang="ts">
import { severityColor } from '@/features/app/components/table/status'
import { computed } from 'vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import { addressContext } from '@/features/app/addressContext'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import RecordDrawer from '@/features/app/components/record/RecordDrawer.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import { formatBytes, formatDateTime } from '@/lib/format'
import { useMessage } from '@/lib/useMessage'
import { vpnPaths } from '../../paths'
import { useWireguardStatusStore, type WireguardEntry } from '../stores/wireguard'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'

/** An instance or peer as `wg` sees it, read-only. */
const props = defineProps<{ id: string }>()
const store = useWireguardStatusStore()
const { render } = useMessage()

const entry = computed(() => store.list.rows.find(({ id }) => id === props.id))

/** Of an allowed IP: it is reached over the tunnel's device, unlike the endpoint. */
const allowedContext = ({ description, device }: WireguardEntry) =>
  addressContext('vpn-peer', { description, interfaceName: device })
</script>

<template>
  <RecordDrawer
    :record="entry"
    :loaded="store.isLoaded"
    :failed="!!store.list.error"
    :denied="store.list.denied"
    :gone-text="$t('vpn.status.gone')"
    :title="
      entry?.kind === 'instance'
        ? $t('vpn.status.wireguard.titles.instance')
        : $t('vpn.status.wireguard.titles.peer')
    "
    :close-to="vpnPaths.statusWireguard"
  >
    <template #default="{ record: entry }">
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">{{ entry.name }}</h2>
        <FactList>
          <FactItem :label="$t('vpn.status.wireguard.fields.status')">
            <v-status-chip :color="severityColor(entry.status.severity)">{{
              render(entry.status.label)
            }}</v-status-chip>
          </FactItem>
          <FactItem :label="$t('vpn.status.wireguard.fields.device')">{{ entry.device }}</FactItem>
          <FactItem
            :label="$t('vpn.status.wireguard.fields.public_key')"
            wide
            :empty="!entry.publicKey"
          >
            <CopyableLabel>{{ entry.publicKey }}</CopyableLabel>
          </FactItem>
          <FactItem
            :label="$t('vpn.status.wireguard.fields.endpoint')"
            wide
            :empty="!entry.endpoint"
          >
            <IpAddressLabel
              v-if="entry.kind === 'peer'"
              :address="entry.endpoint"
              :context="addressContext('vpn-peer', { description: entry.description })"
            />
            <!-- An instance has only the port it listens on. -->
            <CopyableLabel v-else>{{ entry.endpoint }}</CopyableLabel>
          </FactItem>
          <template v-if="entry.kind === 'peer'">
            <FactItem
              :label="$t('vpn.status.wireguard.fields.allowed_ips')"
              wide
              :empty="entry.allowedIps.length === 0"
            >
              <div
                v-for="ip in entry.allowedIps"
                :key="ip"
              >
                <IpAddressLabel
                  :address="ip"
                  :context="allowedContext(entry)"
                />
              </div>
            </FactItem>
            <FactItem
              :label="$t('vpn.status.wireguard.fields.age')"
              wide
            >
              <CopyableLabel
                v-if="entry.handshake !== null"
                :content="formatDateTime(entry.handshake)"
                ><RelativeTime :time="entry.handshake"
              /></CopyableLabel>
              <template v-else>{{ $t('vpn.status.wireguard.never') }}</template>
            </FactItem>
          </template>
          <FactItem
            :label="$t('vpn.status.wireguard.fields.sent')"
            :empty="entry.sent === null"
            >{{ formatBytes(entry.sent ?? 0) }}</FactItem
          >
          <FactItem
            :label="$t('vpn.status.wireguard.fields.received')"
            :empty="entry.received === null"
            >{{ formatBytes(entry.received ?? 0) }}</FactItem
          >
        </FactList>
      </section>
    </template>
  </RecordDrawer>
</template>
