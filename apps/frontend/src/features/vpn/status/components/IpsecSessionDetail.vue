<script setup lang="ts">
import { severityColor } from '@/features/app/components/table/status'
import { computed, watch } from 'vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import { addressContext } from '@/features/app/addressContext'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import DeniedNotice from '@/features/app/components/DeniedNotice.vue'
import DangerZoneSection from '@/features/app/components/DangerZoneSection.vue'
import RecordDrawer from '@/features/app/components/record/RecordDrawer.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import { formatBytes, formatDateTime } from '@/lib/format'
import { useMessage } from '@/lib/useMessage'
import { vpnPaths } from '../../paths'
import { useIpsecSessionsStore, type IpsecSession } from '../stores/ipsecSessions'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'
import { useLoadFailure } from '@/features/app/composables/useLoadFailure'

/** A connection, read-only, its child SAs while it is up, and bringing it up or down. */
const props = defineProps<{ id: string }>()
const store = useIpsecSessionsStore()
const { render } = useMessage()

const session = computed(() => store.list.rows.find(({ id }) => id === props.id))
/** This connection's child SAs, once loaded. */
const children = computed(() =>
  store.children.data?.connection === props.id ? store.children.data.rows : undefined
)

// Loads again when the connection changes, e.g. after Refresh or a connect.
watch(
  session,
  (current) => {
    if (current?.connected) void store.children.load(current.id)
  },
  { immediate: true }
)
const running = (action: 'connect' | 'disconnect') => store.act.running === `${props.id}:${action}`
function run(session: IpsecSession, action: 'connect' | 'disconnect') {
  void store.act.run(session, action)
}

useLoadFailure(
  () => store.children.error,
  () => session.value?.connected && store.children.load(session.value.id)
)

/** An end's configured IKE ID; "%any" lets a peer give any, so it names nobody. */
const identityOf = (id: string) => (id === '%any' ? '' : id)
</script>

<template>
  <RecordDrawer
    :record="session"
    :loaded="store.isLoaded"
    :failed="!!store.list.error"
    :denied="store.list.denied"
    :gone-text="$t('vpn.status.gone')"
    :title="$t('vpn.status.ipsec.titles.connection')"
    :close-to="vpnPaths.statusIpsec"
  >
    <template #default="{ record: session }">
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">{{ session.name }}</h2>
        <FactList>
          <FactItem :label="$t('vpn.status.ipsec.fields.status')">
            <v-status-chip :color="severityColor(session.status.severity)">{{
              render(session.status.label)
            }}</v-status-chip>
          </FactItem>
          <FactItem
            :label="$t('vpn.status.ipsec.fields.version')"
            :empty="!session.version"
          >
            <v-status-chip
              v-if="session.deprecated"
              color="warning"
              >{{
                $t('vpn.status.ipsec.version_deprecated', { version: session.version })
              }}</v-status-chip
            >
            <template v-else>{{ session.version }}</template>
          </FactItem>
          <FactItem
            :label="$t('vpn.status.ipsec.fields.local_address')"
            :empty="!session.localAddress"
          >
            <IpAddressLabel
              :address="session.localAddress"
              :context="
                addressContext('vpn-peer', {
                  identity: identityOf(session.localId),
                  description: session.description,
                })
              "
            />
          </FactItem>
          <FactItem
            :label="$t('vpn.status.ipsec.fields.remote_address')"
            :empty="!session.remoteAddress"
          >
            <IpAddressLabel
              :address="session.remoteAddress"
              :context="
                addressContext('vpn-peer', {
                  identity: identityOf(session.remoteId),
                  description: session.description,
                })
              "
            />
          </FactItem>
          <FactItem
            :label="$t('vpn.status.ipsec.fields.local_id')"
            :empty="!session.localId"
            >{{ session.localId }}</FactItem
          >
          <FactItem
            :label="$t('vpn.status.ipsec.fields.remote_id')"
            :empty="!session.remoteId"
            >{{ session.remoteId }}</FactItem
          >
          <FactItem
            :label="$t('vpn.status.ipsec.fields.local_auth')"
            :empty="!session.localAuth"
            >{{ session.localAuth }}</FactItem
          >
          <FactItem
            :label="$t('vpn.status.ipsec.fields.remote_auth')"
            :empty="!session.remoteAuth"
            >{{ session.remoteAuth }}</FactItem
          >
          <FactItem
            :label="$t('vpn.status.ipsec.fields.time')"
            wide
            :empty="session.installed === null"
          >
            <CopyableLabel :content="formatDateTime(session.installed ?? 0)"
              ><RelativeTime :time="session.installed ?? 0"
            /></CopyableLabel>
          </FactItem>
          <FactItem
            :label="$t('vpn.status.ipsec.fields.bytes_in')"
            :empty="session.bytesIn === null"
            >{{ formatBytes(session.bytesIn ?? 0) }}</FactItem
          >
          <FactItem
            :label="$t('vpn.status.ipsec.fields.bytes_out')"
            :empty="session.bytesOut === null"
            >{{ formatBytes(session.bytesOut ?? 0) }}</FactItem
          >
        </FactList>
      </section>

      <section
        v-if="session.connected"
        class="mb-3"
        aria-labelledby="vpn-status-ipsec-phase2"
      >
        <h2
          id="vpn-status-ipsec-phase2"
          class="text-body-large font-weight-semibold mb-3"
        >
          {{ $t('vpn.status.ipsec.phase2.title') }}
        </h2>
        <DeniedNotice
          v-if="store.children.denied"
          :error="store.children.error"
        />
        <p
          v-else-if="!children && !store.children.error"
          class="text-medium-emphasis mb-0"
          role="status"
        >
          {{ $t('common.loading') }}
        </p>
        <p
          v-else-if="children?.length === 0"
          class="text-body-small text-medium-emphasis mb-0"
        >
          {{ $t('vpn.status.ipsec.phase2.empty') }}
        </p>
        <template v-else-if="children">
          <section
            v-for="child in children"
            :key="child.id"
            class="border rounded pa-4 mb-3"
          >
            <h3 class="text-body-large font-weight-semibold text-break mb-3">{{ child.name }}</h3>
            <FactList>
              <FactItem
                :label="$t('vpn.status.ipsec.phase2.fields.local_subnets')"
                :empty="child.localSubnets.length === 0"
              >
                <div
                  v-for="subnet in child.localSubnets"
                  :key="subnet"
                >
                  <IpAddressLabel
                    :address="subnet"
                    :context="addressContext('vpn-peer', { description: child.description })"
                  />
                </div>
              </FactItem>
              <FactItem
                :label="$t('vpn.status.ipsec.phase2.fields.remote_subnets')"
                :empty="child.remoteSubnets.length === 0"
              >
                <div
                  v-for="subnet in child.remoteSubnets"
                  :key="subnet"
                >
                  <IpAddressLabel
                    :address="subnet"
                    :context="addressContext('vpn-peer', { description: child.description })"
                  />
                </div>
              </FactItem>
              <FactItem
                :label="$t('vpn.status.ipsec.phase2.fields.state')"
                :empty="!child.state"
                >{{ child.state }}</FactItem
              >
              <FactItem
                :label="$t('vpn.status.ipsec.phase2.fields.time')"
                :empty="child.installed === null"
              >
                <CopyableLabel :content="formatDateTime(child.installed ?? 0)"
                  ><RelativeTime :time="child.installed ?? 0"
                /></CopyableLabel>
              </FactItem>
              <FactItem
                :label="$t('vpn.status.ipsec.phase2.fields.spi_in')"
                :empty="!child.spiIn"
                >{{ child.spiIn }}</FactItem
              >
              <FactItem
                :label="$t('vpn.status.ipsec.phase2.fields.spi_out')"
                :empty="!child.spiOut"
                >{{ child.spiOut }}</FactItem
              >
              <FactItem
                :label="$t('vpn.status.ipsec.phase2.fields.bytes_in')"
                :empty="child.bytesIn === null"
                >{{ formatBytes(child.bytesIn ?? 0) }}</FactItem
              >
              <FactItem
                :label="$t('vpn.status.ipsec.phase2.fields.bytes_out')"
                :empty="child.bytesOut === null"
                >{{ formatBytes(child.bytesOut ?? 0) }}</FactItem
              >
            </FactList>
          </section>
        </template>
      </section>

      <ActionError :action="store.act" />
      <v-btn
        v-if="!session.connected"
        variant="tonal"
        :disabled="store.act.busy"
        :loading="running('connect')"
        @click="run(session, 'connect')"
        >{{ $t('vpn.status.actions.connect') }}</v-btn
      >
      <DangerZoneSection
        v-else
        :title="$t('vpn.status.danger_zone')"
      >
        <template #actions>
          <ConfirmingButton
            color="error"
            variant="flat"
            size="small"
            :title="$t('vpn.status.confirm.disconnect.title', { name: session.name })"
            :message="$t('vpn.status.confirm.disconnect.message')"
            :confirm-label="$t('vpn.status.actions.disconnect')"
            :loading="running('disconnect')"
            :disabled="store.act.busy"
            @confirm="run(session, 'disconnect')"
            >{{ $t('vpn.status.actions.disconnect') }}</ConfirmingButton
          >
        </template>
      </DangerZoneSection>
    </template>
  </RecordDrawer>
</template>
