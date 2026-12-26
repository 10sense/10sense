<script setup lang="ts">
import { severityColor } from '@/features/app/components/table/status'
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import { addressContext } from '@/features/app/addressContext'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import DangerZoneSection from '@/features/app/components/DangerZoneSection.vue'
import RecordDrawer from '@/features/app/components/record/RecordDrawer.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import { formatBytes, formatDateTime } from '@/lib/format'
import { useMessage } from '@/lib/useMessage'
import { vpnPaths } from '../../paths'
import {
  useOpenvpnSessionsStore,
  type OpenvpnSession,
  type SessionAction,
} from '../stores/openvpnSessions'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'

/** A connected client or an instance, read-only, and what upstream lets you do with it. */
const props = defineProps<{ id: string }>()
const store = useOpenvpnSessionsStore()
const { render } = useMessage()
const router = useRouter()

const session = computed(() => store.list.rows.find(({ id }) => id === props.id))
const offers = (action: SessionAction) => session.value?.actions.includes(action) ?? false
const running = (action: SessionAction) => store.act.running === `${props.id}:${action}`

async function run(session: OpenvpnSession, action: SessionAction) {
  // A client that is disconnected is gone from the list.
  if ((await store.act.run(session, action)) && action === 'kill') {
    await router.push(vpnPaths.statusOpenvpn)
  }
}
</script>

<template>
  <RecordDrawer
    :record="session"
    :loaded="store.isLoaded"
    :failed="!!store.list.error"
    :denied="store.list.denied"
    :gone-text="$t('vpn.status.gone')"
    :title="
      session && !session.isClient
        ? $t('vpn.status.openvpn.titles.instance')
        : $t('vpn.status.openvpn.titles.session')
    "
    :close-to="vpnPaths.statusOpenvpn"
  >
    <template #default="{ record: session }">
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">
          <CopyableLabel v-if="session.isClient && session.commonName">{{
            session.commonName
          }}</CopyableLabel>
          <template v-else>{{ session.name }}</template>
        </h2>
        <FactList>
          <FactItem :label="$t('vpn.status.openvpn.fields.status')">
            <v-status-chip :color="severityColor(session.status.severity)">{{
              render(session.status.label)
            }}</v-status-chip>
          </FactItem>
          <FactItem :label="$t('vpn.status.openvpn.fields.type')">{{
            render(session.type)
          }}</FactItem>
          <template v-if="session.isClient">
            <FactItem :label="$t('vpn.status.openvpn.fields.name')">{{ session.name }}</FactItem>
            <FactItem
              :label="$t('vpn.status.openvpn.fields.username')"
              :empty="!session.username"
              >{{ session.username }}</FactItem
            >
          </template>
          <FactItem
            :label="$t('vpn.status.openvpn.fields.real_address')"
            wide
            :empty="!session.realAddress"
          >
            <IpAddressLabel
              :address="session.realAddress"
              :context="
                addressContext('vpn-peer', {
                  identity: session.username || session.commonName,
                  description: session.description,
                })
              "
            />
          </FactItem>
          <FactItem
            :label="$t('vpn.status.openvpn.fields.virtual_address')"
            :empty="!session.virtualAddress"
          >
            <IpAddressLabel
              :address="session.virtualAddress"
              :context="
                addressContext('vpn-peer', {
                  identity: session.username || session.commonName,
                  description: session.description,
                })
              "
            />
          </FactItem>
          <FactItem
            :label="$t('vpn.status.openvpn.fields.virtual_ipv6')"
            :empty="!session.virtualIpv6"
          >
            <IpAddressLabel
              :address="session.virtualIpv6"
              :context="
                addressContext('vpn-peer', {
                  identity: session.username || session.commonName,
                  description: session.description,
                })
              "
            />
          </FactItem>
          <FactItem
            :label="$t('vpn.status.openvpn.fields.connected_since')"
            wide
            :empty="session.connectedAt === null && !session.connectedSince"
          >
            <CopyableLabel
              v-if="session.connectedAt !== null"
              :content="formatDateTime(session.connectedAt)"
              ><RelativeTime :time="session.connectedAt"
            /></CopyableLabel>
            <template v-else>{{ session.connectedSince }}</template>
          </FactItem>
          <FactItem
            :label="$t('vpn.status.openvpn.fields.sent')"
            :empty="session.sent === null"
            >{{ formatBytes(session.sent ?? 0) }}</FactItem
          >
          <FactItem
            :label="$t('vpn.status.openvpn.fields.received')"
            :empty="session.received === null"
            >{{ formatBytes(session.received ?? 0) }}</FactItem
          >
        </FactList>
      </section>

      <ActionError :action="store.act" />
      <div
        v-if="offers('start') || offers('restart')"
        class="d-flex ga-2 mb-3"
      >
        <v-btn
          v-if="offers('start')"
          variant="tonal"
          :disabled="store.act.busy"
          :loading="running('start')"
          @click="run(session, 'start')"
          >{{ $t('vpn.status.actions.start') }}</v-btn
        >
        <v-btn
          v-if="offers('restart')"
          variant="tonal"
          :disabled="store.act.busy"
          :loading="running('restart')"
          @click="run(session, 'restart')"
          >{{ $t('vpn.status.actions.restart') }}</v-btn
        >
      </div>

      <DangerZoneSection
        v-if="offers('stop') || offers('kill')"
        :title="$t('vpn.status.danger_zone')"
      >
        <template #actions>
          <ConfirmingButton
            v-if="offers('stop')"
            color="error"
            variant="flat"
            size="small"
            :title="$t('vpn.status.confirm.stop.title', { name: session.name })"
            :message="$t('vpn.status.confirm.stop.message')"
            :confirm-label="$t('vpn.status.actions.stop')"
            :loading="running('stop')"
            :disabled="store.act.busy"
            @confirm="run(session, 'stop')"
            >{{ $t('vpn.status.actions.stop') }}</ConfirmingButton
          >
          <ConfirmingButton
            v-if="offers('kill')"
            color="error"
            variant="flat"
            size="small"
            :title="
              $t('vpn.status.confirm.kill.title', { name: session.commonName || session.name })
            "
            :message="$t('vpn.status.confirm.kill.message')"
            :confirm-label="$t('vpn.status.actions.kill')"
            :loading="running('kill')"
            :disabled="store.act.busy"
            @confirm="run(session, 'kill')"
            >{{ $t('vpn.status.actions.kill') }}</ConfirmingButton
          >
        </template>
      </DangerZoneSection>
    </template>
  </RecordDrawer>
</template>
