<script setup lang="ts">
import { BTableSimple, BTbody, BTd, BTh, BThead, BTr } from 'bootstrap-vue-next'
import CopyableLabel from '@/features/app/components/CopyableLabel.vue'
import SettingsCard from '@/features/settings/components/SettingsCard.vue'
import { formatBitrate, formatBytes } from '@/lib/format'
import { PEER_TTL, type RecentPeer } from '../composables/useTalkerHistory'

/** Who sends to a host; those that no longer do fade out. */
defineProps<{ peers: RecentPeer[] }>()
</script>

<template>
  <SettingsCard :title="$t('reporting.traffic.top_talkers.connections.title')">
    <template #info>
      <BTableSimple
        small
        responsive
        class="connections align-middle mb-0"
        :aria-label="$t('reporting.traffic.top_talkers.connections.title')"
      >
        <BThead>
          <BTr>
            <BTh
              scope="col"
              class="peer"
              >{{ $t('reporting.traffic.top_talkers.connections.peer') }}</BTh
            >
            <BTh
              scope="col"
              class="text-end"
              >{{ $t('reporting.traffic.top_talkers.connections.in') }}</BTh
            >
            <BTh
              scope="col"
              class="text-end"
              >{{ $t('reporting.traffic.top_talkers.connections.total') }}</BTh
            >
          </BTr>
        </BThead>
        <BTbody>
          <BTr
            v-for="peer in peers"
            :key="peer.address"
            :class="{ gone: peer.goneSince !== undefined }"
            :style="{ animationDuration: `${PEER_TTL}ms` }"
          >
            <BTh
              scope="row"
              class="fw-normal text-break"
              ><CopyableLabel>{{ peer.address }}</CopyableLabel></BTh
            >
            <BTd class="text-end text-nowrap">{{ formatBitrate(peer.rate) }}</BTd>
            <BTd class="text-end text-nowrap">{{ formatBytes(peer.total) }}</BTd>
          </BTr>
        </BTbody>
      </BTableSimple>
    </template>
  </SettingsCard>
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
