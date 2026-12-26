<script setup lang="ts">
import { severityColor } from '@/features/app/components/table/status'
import { computed } from 'vue'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import { addressContext } from '@/features/app/addressContext'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import RecordDrawer from '@/features/app/components/record/RecordDrawer.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import InterfaceBadge from '@/features/app/components/interfaces/InterfaceBadge.vue'
import { formatDateTime } from '@/lib/format'
import { createPath, servicesPaths } from '../../paths'
import { useDnsmasqLeasesStore, type Lease } from '../stores/leases'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'

/**
 * A lease, read-only: what dnsmasq handed out to whom, and until when. Below
 * it, a host entry that reserves the address for the client, or the one that
 * does.
 */
const props = defineProps<{ id: string }>()
const store = useDnsmasqLeasesStore()

const lease = computed(() => store.list.rows.find(({ id }) => id === props.id))

/**
 * As upstream: a new host with the address and name, and whichever of the
 * client's identifiers it has: both can identify a DHCPv4 client, so neither is
 * guessed from the address family. A client identifier that is not a hex
 * sequence cannot be matched on.
 */
const addReservation = (lease: Lease) => ({
  path: createPath(servicesPaths.dnsmasqHosts),
  query: {
    ip: lease.ip,
    ...(lease.hostname ? { host: lease.hostname } : {}),
    ...(lease.clientId.includes(':') ? { client_id: lease.clientId } : {}),
    ...(lease.mac ? { hwaddr: lease.mac } : {}),
  },
})
/** The host entry, searched for by the identifier it matches on. */
const findReservation = (lease: Lease) => ({
  path: servicesPaths.dnsmasqHosts,
  query: { search: lease.reservedBy === 'client_id' ? lease.clientId : lease.mac },
})
</script>

<template>
  <RecordDrawer
    :record="lease"
    :loaded="store.isLoaded"
    :failed="!!store.list.error"
    :denied="store.list.denied"
    :gone-text="$t('services.dnsmasq.leases.gone')"
    :title="$t('services.dnsmasq.leases.title_one')"
    :close-to="servicesPaths.dnsmasqLeases"
  >
    <template #default="{ record: lease }">
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">
          <CopyableLabel>{{ lease.hostname || lease.ip }}</CopyableLabel>
        </h2>
        <FactList>
          <FactItem
            :label="$t('services.dnsmasq.leases.columns.ip')"
            wide
          >
            <IpAddressLabel
              :address="lease.ip"
              :context="
                addressContext('address', {
                  hostname: lease.hostname,
                  mac: lease.mac,
                  vendor: lease.vendor,
                  clientId: lease.clientId,
                  interfaceName: lease.interface,
                })
              "
            />
          </FactItem>
          <FactItem :label="$t('services.dnsmasq.leases.columns.interface')">
            <InterfaceBadge
              v-if="lease.interface"
              :name="lease.interface"
            />
            <span
              v-else
              class="text-disabled"
              >–</span
            >
          </FactItem>
          <FactItem :label="$t('services.dnsmasq.leases.columns.type')">
            <v-status-chip :color="severityColor(lease.reserved ? 'success' : 'secondary')">{{
              lease.reserved
                ? $t('services.dnsmasq.leases.types.static')
                : $t('services.dnsmasq.leases.types.dynamic')
            }}</v-status-chip>
          </FactItem>
          <FactItem
            :label="$t('services.dnsmasq.leases.columns.mac')"
            wide
          >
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
          </FactItem>
          <FactItem
            :label="$t('services.dnsmasq.leases.columns.iaid')"
            wide
          >
            <template v-if="lease.iaid">{{ lease.iaid }}</template>
            <span
              v-else
              class="text-disabled"
              >–</span
            >
          </FactItem>
          <FactItem
            :label="$t('services.dnsmasq.leases.columns.duid')"
            wide
          >
            <CopyableLabel v-if="lease.clientId">{{ lease.clientId }}</CopyableLabel>
            <span
              v-else
              class="text-disabled"
              >–</span
            >
          </FactItem>
          <!-- The full date and time is what is copied. -->
          <FactItem :label="$t('services.dnsmasq.leases.columns.expires')">
            <CopyableLabel
              v-if="lease.expires"
              :content="formatDateTime(lease.expires)"
              ><RelativeTime :time="lease.expires"
            /></CopyableLabel>
            <template v-else>{{ $t('services.dnsmasq.leases.never') }}</template>
          </FactItem>
        </FactList>
      </section>

      <div class="d-flex flex-wrap ga-2">
        <v-btn
          v-if="lease.reserved"
          variant="tonal"
          :to="findReservation(lease)"
        >
          {{ $t('services.dnsmasq.leases.find_reservation') }}
        </v-btn>
        <v-btn
          v-else
          variant="tonal"
          :to="addReservation(lease)"
        >
          {{ $t('services.dnsmasq.leases.add_reservation') }}
        </v-btn>
      </div>
    </template>
  </RecordDrawer>
</template>
