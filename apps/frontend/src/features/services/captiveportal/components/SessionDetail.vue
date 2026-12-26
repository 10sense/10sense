<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import { addressContext } from '@/features/app/addressContext'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import DangerZoneSection from '@/features/app/components/DangerZoneSection.vue'
import RecordDrawer from '@/features/app/components/record/RecordDrawer.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import { useCloseAfter } from '@/features/app/composables/useCloseAfter'
import { formatBytes, formatDateTime } from '@/lib/format'
import { servicesPaths } from '../../paths'
import { useCaptivePortalSessionsStore, type Session } from '../stores/sessions'
import { useCaptivePortalZonesStore } from '../stores/zones'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'

/** A client's session, read-only, and disconnecting it. */
const props = defineProps<{ id: string }>()
const store = useCaptivePortalSessionsStore()
const zones = useCaptivePortalZonesStore()
const closeAfter = useCloseAfter(servicesPaths.captivePortalSessions)

const session = computed(() => store.list.rows.find(({ id }) => id === props.id))
/** Its first address, then those it roamed to. */
const addresses = computed(() =>
  session.value ? [...new Set([session.value.ip, ...session.value.ips].filter(Boolean))] : []
)
const zoneOf = (session: Session) => zones.names.get(session.zoneid) ?? session.zoneid
const nameOf = (session: Session) => session.user || session.ip

/** The session a disconnect was tried on: its failure belongs to it alone. */
const triedId = ref<string>()
const failedError = computed(() =>
  store.disconnect.error && triedId.value === props.id ? store.disconnect.error : undefined
)
// Its `ActionError` goes with it, and starts afresh.
watch(
  () => session.value?.id,
  () => (triedId.value = undefined)
)
function disconnect(session: Session) {
  triedId.value = session.id
  void closeAfter(() => store.disconnect.run(session.id, nameOf(session)))
}
</script>

<template>
  <RecordDrawer
    :record="session"
    :loaded="store.isLoaded"
    :failed="!!store.list.error"
    :denied="store.list.denied"
    :gone-text="$t('services.captive_portal.sessions.gone')"
    :title="$t('services.captive_portal.sessions.title_one')"
    :close-to="servicesPaths.captivePortalSessions"
  >
    <template #default="{ record: session }">
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">
          <CopyableLabel>{{ nameOf(session) }}</CopyableLabel>
        </h2>
        <FactList>
          <FactItem
            :label="$t('services.captive_portal.sessions.columns.ip')"
            wide
          >
            <div
              v-for="address in addresses"
              :key="address"
            >
              <IpAddressLabel
                :address="address"
                :context="addressContext('address', { mac: session.mac, identity: session.user })"
              />
            </div>
          </FactItem>
          <FactItem
            :label="$t('services.captive_portal.sessions.columns.mac')"
            wide
          >
            <CopyableLabel v-if="session.mac">{{ session.mac }}</CopyableLabel>
            <span
              v-else
              class="text-disabled"
              >–</span
            >
          </FactItem>
          <FactItem :label="$t('services.captive_portal.sessions.columns.zone')">{{
            zoneOf(session)
          }}</FactItem>
          <FactItem :label="$t('services.captive_portal.sessions.columns.via')">
            <template v-if="session.via">{{ session.via }}</template>
            <span
              v-else
              class="text-disabled"
              >–</span
            >
          </FactItem>
          <FactItem :label="$t('services.captive_portal.sessions.columns.bytes_in')">{{
            formatBytes(session.bytesIn)
          }}</FactItem>
          <FactItem :label="$t('services.captive_portal.sessions.columns.bytes_out')">{{
            formatBytes(session.bytesOut)
          }}</FactItem>
          <!-- The full date and time is what is copied. -->
          <FactItem :label="$t('services.captive_portal.sessions.columns.since')">
            <CopyableLabel :content="formatDateTime(session.since)"
              ><RelativeTime :time="session.since"
            /></CopyableLabel>
          </FactItem>
          <FactItem :label="$t('services.captive_portal.sessions.columns.last_accessed')">
            <CopyableLabel :content="formatDateTime(session.lastAccessed)"
              ><RelativeTime :time="session.lastAccessed"
            /></CopyableLabel>
          </FactItem>
          <FactItem
            :label="$t('services.captive_portal.sessions.columns.session')"
            wide
          >
            <CopyableLabel>{{ session.id }}</CopyableLabel>
          </FactItem>
        </FactList>
      </section>

      <DangerZoneSection :title="$t('services.common.danger_zone')">
        <ActionError :action="store.disconnect" />
        <template #actions>
          <ConfirmingButton
            :color="failedError ? 'warning' : 'error'"
            variant="flat"
            size="small"
            :title="$t('services.captive_portal.sessions.disconnect.title')"
            :message="$t('services.captive_portal.sessions.disconnect.message')"
            :confirm-label="$t('services.captive_portal.sessions.disconnect.label')"
            :loading="store.disconnect.busy"
            :disabled="!!failedError"
            @confirm="disconnect(session)"
          >
            {{
              failedError
                ? $t('services.captive_portal.sessions.disconnect.failed_label')
                : $t('services.captive_portal.sessions.disconnect.label')
            }}
          </ConfirmingButton>
        </template>
      </DangerZoneSection>
    </template>
  </RecordDrawer>
</template>
