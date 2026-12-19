<script setup lang="ts">
import { severityColor } from '@/features/app/components/table/status'
import { computed } from 'vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import { formatBytes, formatDateTime } from '@/lib/format'
import { useMessage } from '@/lib/useMessage'
import { vpnPaths } from '../../paths'
import { useWireguardStatusStore } from '../stores/wireguard'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'

/** An instance or peer as `wg` sees it, read-only. */
const props = defineProps<{ id: string }>()
const store = useWireguardStatusStore()
const { render } = useMessage()

const entry = computed(() => store.list.rows.find(({ id }) => id === props.id))
</script>

<template>
  <DetailDrawer
    :loading="!entry && !store.isLoaded && !store.list.error"
    :title="
      entry?.kind === 'instance'
        ? $t('vpn.status.wireguard.titles.instance')
        : $t('vpn.status.wireguard.titles.peer')
    "
    :close-to="vpnPaths.statusWireguard"
  >
    <section
      v-if="entry"
      class="border rounded pa-4 mb-3"
    >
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
          <CopyableLabel>{{ entry.endpoint }}</CopyableLabel>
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
              <CopyableLabel>{{ ip }}</CopyableLabel>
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
    <StateNotice
      v-else-if="store.isLoaded"
      state="empty"
      :message="$t('vpn.status.gone')"
    />
    <template #footer="{ close }"><DrawerFooter @close="close" /></template>
  </DetailDrawer>
</template>
