<script setup lang="ts">
import { severityColor } from '@/features/app/components/table/status'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import DangerZoneSection from '@/features/app/components/DangerZoneSection.vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import { formatDateTime } from '@/lib/format'
import { createPath, servicesPaths } from '../../../paths'
import { leaseStateKey, leaseTypeKey, leaseVariant } from '../leaseText'
import { useKeaLeases6Store, type Lease6 } from '../stores/leases'
import { mdiPlus } from '@mdi/js'

/**
 * A lease, read-only: the address or delegated prefix Kea handed out to whom,
 * and until when. Below it, a reservation for the client (or the one it has),
 * and deleting the lease.
 */
const props = defineProps<{ id: string }>()
const store = useKeaLeases6Store()
const router = useRouter()

const lease = computed(() => store.list.rows.find(({ id }) => id === props.id))

/**
 * As upstream: a new reservation on this address (or prefix) and name, by one
 * of the client's identifiers.
 */
const addReservation = (lease: Lease6, by: 'duid' | 'hw_address') => ({
  path: createPath(servicesPaths.keaDhcpv6Reservations),
  query: {
    subnet: lease.subnetId,
    ...(lease.delegated
      ? { prefix: `${lease.ip}/${lease.prefixLength}` }
      : { ip_address: lease.ip }),
    hostname: lease.hostname,
    [by]: by === 'duid' ? lease.duid : lease.mac,
  },
})
/** The reservation, searched for by the identifier it matches on. */
const findReservation = (lease: Lease6) => ({
  path: servicesPaths.keaDhcpv6Reservations,
  query: { search: lease.reservedBy === 'hwaddr' ? lease.mac : lease.duid },
})

/** The lease a delete was tried on: its failure belongs to it alone. */
const triedId = ref<string>()
const failedError = computed(() =>
  store.removal.error && triedId.value === props.id ? store.removal.error : undefined
)
// Another lease's drawer: the error was this one's.
watch(
  () => props.id,
  () => store.removal.clear()
)
async function remove(lease: Lease6) {
  triedId.value = lease.id
  if (await store.removal.run(lease.ip, lease.hostname || lease.ip)) {
    await router.push(servicesPaths.keaDhcpv6Leases)
  }
}
</script>

<template>
  <DetailDrawer
    :loading="!lease && !store.isLoaded && !store.list.error"
    :title="$t('services.kea.dhcpv6.leases.title_one')"
    :close-to="servicesPaths.keaDhcpv6Leases"
  >
    <template v-if="lease">
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">
          <CopyableLabel>{{ lease.hostname || lease.ip }}</CopyableLabel>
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
              {{ $t('services.kea.dhcpv6.leases.columns.ip') }}
            </dt>
            <dd class="mb-0 text-break">
              <CopyableLabel>{{ lease.ip }}</CopyableLabel>
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="12"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.kea.dhcpv6.leases.columns.interface') }}
            </dt>
            <dd class="mb-0">
              <InterfaceBadge
                v-if="lease.interface"
                :name="lease.interface"
              />
              <span
                v-else
                class="text-disabled"
                >–</span
              >
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="12"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.kea.dhcpv6.leases.columns.mac') }}
            </dt>
            <dd class="mb-0 text-break">
              <template v-if="lease.mac">
                <CopyableLabel>{{ lease.mac }}</CopyableLabel>
                <div
                  v-if="lease.vendor"
                  class="text-body-small text-medium-emphasis"
                >
                  {{ lease.vendor }}
                </div>
              </template>
              <span
                v-else
                class="text-disabled"
                >–</span
              >
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="12"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.kea.dhcpv6.leases.columns.duid') }}
            </dt>
            <dd class="mb-0 text-break">
              <CopyableLabel v-if="lease.duid">{{ lease.duid }}</CopyableLabel>
              <span
                v-else
                class="text-disabled"
                >–</span
              >
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="12"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.kea.dhcpv6.leases.columns.iaid') }}
            </dt>
            <dd class="mb-0 text-break">
              <span
                v-if="!lease.iaid"
                class="text-disabled"
                >–</span
              >
              <template v-else>{{ lease.iaid }}</template>
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.kea.dhcpv6.leases.columns.kind') }}
            </dt>
            <dd class="mb-0">{{ lease.type || '–' }}</dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.kea.dhcpv6.leases.columns.length') }}
            </dt>
            <dd class="mb-0">{{ lease.prefixLength }}</dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.kea.dhcpv6.leases.start') }}
            </dt>
            <!-- The full date and time is what is copied. -->
            <dd class="mb-0">
              <CopyableLabel :content="formatDateTime(lease.start)"
                ><RelativeTime :time="lease.start"
              /></CopyableLabel>
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.kea.dhcpv6.leases.columns.expires') }}
            </dt>
            <dd class="mb-0">
              <CopyableLabel :content="formatDateTime(lease.expires)"
                ><RelativeTime :time="lease.expires"
              /></CopyableLabel>
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.kea.dhcpv6.leases.columns.state') }}
            </dt>
            <dd class="mb-0">
              <v-status-chip :color="severityColor(leaseVariant(lease.state))">{{
                $t(leaseStateKey(lease.state))
              }}</v-status-chip>
            </dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.kea.dhcpv6.leases.columns.type') }}
            </dt>
            <dd class="mb-0">{{ $t(leaseTypeKey(lease.reserved)) }}</dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('services.kea.dhcpv6.leases.columns.lifetime') }}
            </dt>
            <dd class="mb-0">
              {{ $t('services.kea.dhcpv6.leases.seconds', { value: lease.lifetime }) }}
            </dd>
          </v-col>
        </v-row>
      </section>

      <div class="d-flex justify-end mb-3">
        <v-btn
          v-if="lease.reserved"
          variant="outlined"
          size="small"
          :to="findReservation(lease)"
        >
          {{ $t('services.kea.dhcpv6.leases.find_reservation') }}
        </v-btn>
        <v-menu
          v-else-if="lease.duid || lease.mac"
          location="bottom end"
        >
          <template #activator="{ props: activator }">
            <v-btn
              v-bind="activator"
              variant="outlined"
              size="small"
              append-icon="$dropdown"
            >
              <v-icon
                :icon="mdiPlus"
                class="me-1"
                aria-hidden="true"
              />{{ $t('services.kea.dhcpv6.leases.add_reservation') }}
            </v-btn>
          </template>
          <v-list role="menu">
            <v-list-item
              role="menuitem"
              v-if="lease.duid"
              :to="addReservation(lease, 'duid')"
            >
              {{ $t('services.kea.dhcpv6.leases.reserve_by_duid') }}
            </v-list-item>
            <v-list-item
              role="menuitem"
              v-if="lease.mac"
              :to="addReservation(lease, 'hw_address')"
            >
              {{ $t('services.kea.dhcpv6.leases.reserve_by_mac') }}
            </v-list-item>
          </v-list>
        </v-menu>
      </div>

      <DangerZoneSection :title="$t('services.common.danger_zone')">
        <ActionError :action="store.removal" />
        <template #actions>
          <ConfirmingButton
            :color="failedError ? 'warning' : 'error'"
            variant="flat"
            size="small"
            :title="$t('services.kea.dhcpv6.leases.remove.title')"
            :message="$t('services.kea.dhcpv6.leases.remove.message')"
            :confirm-label="$t('services.kea.dhcpv6.leases.remove.label')"
            :loading="store.removal.busy"
            :disabled="!!failedError"
            @confirm="remove(lease)"
          >
            {{
              failedError
                ? $t('services.kea.dhcpv6.leases.remove.failed_label')
                : $t('services.kea.dhcpv6.leases.remove.label')
            }}
          </ConfirmingButton>
        </template>
      </DangerZoneSection>
    </template>
    <StateNotice
      v-else-if="store.isLoaded"
      state="empty"
      :message="$t('services.kea.dhcpv6.leases.gone')"
    />
    <template #footer="{ close }"><DrawerFooter @close="close" /></template>
  </DetailDrawer>
</template>
