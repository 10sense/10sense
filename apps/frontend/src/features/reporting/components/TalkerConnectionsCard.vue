<script setup lang="ts">
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import { formatBitrate, formatBytes } from '@/lib/format'
import { PEER_TTL, type RecentPeer } from '../composables/useTalkerHistory'

/** Who sends to a host; those that no longer do fade out. */
defineProps<{ peers: RecentPeer[] }>()
</script>

<template>
  <SectionCard :title="$t('reporting.traffic.top_talkers.connections.title')">
    <template #info>
      <v-table class="connections mb-0">
        <caption class="d-sr-only">
          {{
            $t('reporting.traffic.top_talkers.connections.title')
          }}
        </caption>
        <thead>
          <tr>
            <th
              scope="col"
              class="peer"
            >
              {{ $t('reporting.traffic.top_talkers.connections.peer') }}
            </th>
            <th
              scope="col"
              class="text-end"
            >
              {{ $t('reporting.traffic.top_talkers.connections.in') }}
            </th>
            <th
              scope="col"
              class="text-end"
            >
              {{ $t('reporting.traffic.top_talkers.connections.total') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="peer in peers"
            :key="peer.address"
            :class="{ gone: peer.goneSince !== undefined }"
            :style="{ animationDuration: `${PEER_TTL}ms` }"
          >
            <th
              scope="row"
              class="font-weight-regular text-break"
            >
              <IpAddressLabel
                :address="peer.address"
                :context="{ name: 'address' }"
              />
            </th>
            <td class="text-end text-no-wrap">{{ formatBitrate(peer.rate) }}</td>
            <td class="text-end text-no-wrap">{{ formatBytes(peer.total) }}</td>
          </tr>
        </tbody>
      </v-table>
    </template>
  </SectionCard>
</template>

<style scoped>
/* The columns stay in place as connections come and go. */
.connections :deep(table),
table.connections {
  table-layout: fixed;
  font-variant-numeric: tabular-nums;
}
.peer {
  width: 45%;
}
.gone {
  animation: fade-out linear forwards;
}
@keyframes fade-out {
  to {
    opacity: 0;
  }
}
</style>
