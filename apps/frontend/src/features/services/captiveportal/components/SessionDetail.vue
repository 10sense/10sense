<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import DangerZoneSection from '@/features/app/components/DangerZoneSection.vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import { formatBytes, formatDateTime } from '@/lib/format'
import { servicesPaths } from '../../paths'
import { useCaptivePortalSessionsStore, type Session } from '../stores/sessions'
import { useCaptivePortalZonesStore } from '../stores/zones'

/** A client's session, read-only, and disconnecting it. */
const props = defineProps<{ id: string }>()
const store = useCaptivePortalSessionsStore()
const zones = useCaptivePortalZonesStore()
const router = useRouter()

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
watch(
  () => props.id,
  () => store.disconnect.clear()
)
async function disconnect(session: Session) {
  triedId.value = session.id
  if (await store.disconnect.run(session.id, nameOf(session))) {
    await router.push(servicesPaths.captivePortalSessions)
  }
}
</script>

<template>
  <DetailDrawer
    :loading="!session && !store.isLoaded && !store.list.error"
    :title="$t('services.captive_portal.sessions.title_one')"
    :close-to="servicesPaths.captivePortalSessions"
  >
    <template v-if="session">
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">
          <CopyableLabel>{{ nameOf(session) }}</CopyableLabel>
        </h2>
        <v-row
          tag="dl"
          dense
          class="mb-0"
        >
          <v-col
            tag="div"
            cols="12"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.captive_portal.sessions.columns.ip') }}
            </dt>
            <dd class="mb-0 text-break">
              <div
                v-for="address in addresses"
                :key="address"
              >
                <CopyableLabel>{{ address }}</CopyableLabel>
              </div>
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="12"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.captive_portal.sessions.columns.mac') }}
            </dt>
            <dd class="mb-0">
              <CopyableLabel v-if="session.mac">{{ session.mac }}</CopyableLabel>
              <span
                v-else
                class="text-disabled"
                >–</span
              >
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.captive_portal.sessions.columns.zone') }}
            </dt>
            <dd class="mb-0">{{ zoneOf(session) }}</dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.captive_portal.sessions.columns.via') }}
            </dt>
            <dd class="mb-0">
              <template v-if="session.via">{{ session.via }}</template>
              <span
                v-else
                class="text-disabled"
                >–</span
              >
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.captive_portal.sessions.columns.bytes_in') }}
            </dt>
            <dd class="mb-0">{{ formatBytes(session.bytesIn) }}</dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.captive_portal.sessions.columns.bytes_out') }}
            </dt>
            <dd class="mb-0">{{ formatBytes(session.bytesOut) }}</dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.captive_portal.sessions.columns.since') }}
            </dt>
            <!-- The full date and time is what is copied. -->
            <dd class="mb-0">
              <CopyableLabel :content="formatDateTime(session.since)"
                ><RelativeTime :time="session.since"
              /></CopyableLabel>
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.captive_portal.sessions.columns.last_accessed') }}
            </dt>
            <dd class="mb-0">
              <CopyableLabel :content="formatDateTime(session.lastAccessed)"
                ><RelativeTime :time="session.lastAccessed"
              /></CopyableLabel>
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="12"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.captive_portal.sessions.columns.session') }}
            </dt>
            <dd class="mb-0 text-break">
              <CopyableLabel>{{ session.id }}</CopyableLabel>
            </dd>
          </v-col>
        </v-row>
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
    <StateNotice
      v-else-if="store.isLoaded"
      state="empty"
      :message="$t('services.captive_portal.sessions.gone')"
    />
    <template #footer="{ close }"><DrawerFooter @close="close" /></template>
  </DetailDrawer>
</template>
