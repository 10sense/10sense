<script setup lang="ts">
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'
import { faPlus } from '@fortawesome/free-solid-svg-icons'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { BBadge, BButton, BDropdown, BDropdownItem } from 'bootstrap-vue-next'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import DangerZoneSection from '@/features/app/components/DangerZoneSection.vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import ActionError from '@/features/settings/components/common/ActionError.vue'
import DrawerFooter from '@/features/settings/components/common/DrawerFooter.vue'
import StateNotice from '@/features/settings/components/common/StateNotice.vue'
import { formatDateTime } from '@/lib/format'
import { createPath, servicesPaths } from '../../../paths'
import { leaseStateKey, leaseTypeKey, leaseVariant } from '../leaseText'
import { useKeaLeases4Store, type Lease4 } from '../stores/leases'

/**
 * A lease, read-only: what Kea handed out to whom, and until when. Below it, a
 * reservation for the client (or the one it has), and deleting the lease.
 */
const props = defineProps<{ id: string }>()
const store = useKeaLeases4Store()
const router = useRouter()

const lease = computed(() => store.list.rows.find(({ id }) => id === props.id))

/** As upstream: a new reservation on this address and name, by one of the client's identifiers. */
const addReservation = (lease: Lease4, by: 'hw_address' | 'client_id') => ({
  path: createPath(servicesPaths.keaDhcpv4Reservations),
  query: {
    subnet: lease.subnetId,
    ip_address: lease.ip,
    hostname: lease.hostname,
    [by]: by === 'hw_address' ? lease.mac : lease.clientId,
  },
})
/** The reservation, searched for by the identifier it matches on. */
const findReservation = (lease: Lease4) => ({
  path: servicesPaths.keaDhcpv4Reservations,
  query: { search: lease.reservedBy === 'client_id' ? lease.clientId : lease.mac },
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
async function remove(lease: Lease4) {
  triedId.value = lease.id
  if (await store.removal.run(lease.ip, lease.hostname || lease.ip)) {
    await router.push(servicesPaths.keaDhcpv4Leases)
  }
}
</script>

<template>
  <DetailDrawer
    :loading="!lease && !store.isLoaded && !store.list.error"
    :title="$t('services.kea.dhcpv4.leases.title_one')"
    :close-to="servicesPaths.keaDhcpv4Leases"
  >
    <template v-if="lease">
      <section class="card card-body mb-3">
        <h2 class="fs-5 fw-semibold text-break mb-3">
          <CopyableLabel>{{ lease.hostname || lease.ip }}</CopyableLabel>
        </h2>
        <dl class="facts mb-0">
          <div class="wide">
            <dt class="small fw-normal text-body-secondary">
              {{ $t('services.kea.dhcpv4.leases.columns.ip') }}
            </dt>
            <dd class="mb-0 text-break">
              <CopyableLabel>{{ lease.ip }}</CopyableLabel>
            </dd>
          </div>
          <div class="wide">
            <dt class="small fw-normal text-body-secondary">
              {{ $t('services.kea.dhcpv4.leases.columns.interface') }}
            </dt>
            <dd class="mb-0">
              <InterfaceBadge
                v-if="lease.interface"
                :name="lease.interface"
              />
              <span
                v-else
                class="text-body-tertiary"
                >–</span
              >
            </dd>
          </div>
          <div class="wide">
            <dt class="small fw-normal text-body-secondary">
              {{ $t('services.kea.dhcpv4.leases.columns.mac') }}
            </dt>
            <dd class="mb-0 text-break">
              <template v-if="lease.mac">
                <CopyableLabel>{{ lease.mac }}</CopyableLabel>
                <div
                  v-if="lease.vendor"
                  class="small text-body-secondary"
                >
                  {{ lease.vendor }}
                </div>
              </template>
              <span
                v-else
                class="text-body-tertiary"
                >–</span
              >
            </dd>
          </div>
          <div class="wide">
            <dt class="small fw-normal text-body-secondary">
              {{ $t('services.kea.dhcpv4.leases.columns.client_id') }}
            </dt>
            <dd class="mb-0 text-break">
              <CopyableLabel v-if="lease.clientId">{{ lease.clientId }}</CopyableLabel>
              <span
                v-else
                class="text-body-tertiary"
                >–</span
              >
            </dd>
          </div>
          <div>
            <dt class="small fw-normal text-body-secondary">
              {{ $t('services.kea.dhcpv4.leases.start') }}
            </dt>
            <!-- The full date and time is what is copied. -->
            <dd class="mb-0">
              <CopyableLabel :content="formatDateTime(lease.start)"
                ><RelativeTime :time="lease.start"
              /></CopyableLabel>
            </dd>
          </div>
          <div>
            <dt class="small fw-normal text-body-secondary">
              {{ $t('services.kea.dhcpv4.leases.columns.expires') }}
            </dt>
            <dd class="mb-0">
              <CopyableLabel :content="formatDateTime(lease.expires)"
                ><RelativeTime :time="lease.expires"
              /></CopyableLabel>
            </dd>
          </div>
          <div>
            <dt class="small fw-normal text-body-secondary">
              {{ $t('services.kea.dhcpv4.leases.columns.state') }}
            </dt>
            <dd class="mb-0">
              <BBadge :variant="leaseVariant(lease.state)">{{
                $t(leaseStateKey(lease.state))
              }}</BBadge>
            </dd>
          </div>
          <div>
            <dt class="small fw-normal text-body-secondary">
              {{ $t('services.kea.dhcpv4.leases.columns.type') }}
            </dt>
            <dd class="mb-0">{{ $t(leaseTypeKey(lease.reserved)) }}</dd>
          </div>
          <div>
            <dt class="small fw-normal text-body-secondary">
              {{ $t('services.kea.dhcpv4.leases.columns.lifetime') }}
            </dt>
            <dd class="mb-0">
              {{ $t('services.kea.dhcpv4.leases.seconds', { value: lease.lifetime }) }}
            </dd>
          </div>
        </dl>
      </section>

      <div class="d-flex justify-content-end mb-3">
        <BButton
          v-if="lease.reserved"
          variant="outline-secondary"
          size="sm"
          :to="findReservation(lease)"
        >
          {{ $t('services.kea.dhcpv4.leases.find_reservation') }}
        </BButton>
        <BDropdown
          v-else-if="lease.mac || lease.clientId"
          variant="outline-secondary"
          size="sm"
          placement="bottom-end"
        >
          <template #button-content>
            <FontAwesomeIcon
              :icon="faPlus"
              class="me-1"
              aria-hidden="true"
            />{{ $t('services.kea.dhcpv4.leases.add_reservation') }}
          </template>
          <BDropdownItem
            v-if="lease.mac"
            :to="addReservation(lease, 'hw_address')"
          >
            {{ $t('services.kea.dhcpv4.leases.reserve_by_mac') }}
          </BDropdownItem>
          <BDropdownItem
            v-if="lease.clientId"
            :to="addReservation(lease, 'client_id')"
          >
            {{ $t('services.kea.dhcpv4.leases.reserve_by_client_id') }}
          </BDropdownItem>
        </BDropdown>
      </div>

      <DangerZoneSection aria-labelledby="kea4-lease-danger">
        <h2
          id="kea4-lease-danger"
          class="fs-6 fw-semibold mb-3"
        >
          {{ $t('services.common.danger_zone') }}
        </h2>
        <ActionError :action="store.removal" />
        <div>
          <ConfirmingButton
            :variant="failedError ? 'warning' : 'danger'"
            size="sm"
            :title="$t('services.kea.dhcpv4.leases.remove.title')"
            :message="$t('services.kea.dhcpv4.leases.remove.message')"
            :confirm-label="$t('services.kea.dhcpv4.leases.remove.label')"
            :loading="store.removal.busy"
            :disabled="!!failedError"
            @confirm="remove(lease)"
          >
            {{
              failedError
                ? $t('services.kea.dhcpv4.leases.remove.failed_label')
                : $t('services.kea.dhcpv4.leases.remove.label')
            }}
          </ConfirmingButton>
        </div>
      </DangerZoneSection>
    </template>
    <StateNotice
      v-else-if="store.isLoaded"
      state="empty"
      :message="$t('services.kea.dhcpv4.leases.gone')"
    />
    <template #footer="{ close }"><DrawerFooter @close="close" /></template>
  </DetailDrawer>
</template>

<style scoped>
.facts {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem 1rem;
}
.wide {
  grid-column: 1 / -1;
}
</style>
