<script setup lang="ts">
import { computed } from 'vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import { formatBytes } from '@/lib/format'
import { useWireguardStatusStore } from '@/features/vpn/status/stores/wireguard'
import { useWireguardServiceStore } from '@/features/vpn/wireguard/stores/service'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useGatedSlicePoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'

/**
 * Wireguard.js: the peers, online first, then stale, then offline, with their
 * allowed IPs, last handshake and traffic.
 */
defineProps<WidgetProps>()

const { enabled } = useWireguardServiceStore()
const { list } = useWireguardStatusStore()
useGatedSlicePoll(enabled.state, list)

const order = { success: 0, warning: 1 } as Record<string, number>
const rank = (severity: string) => order[severity] ?? 2

const peers = computed(() =>
  list.rows
    .filter((entry) => entry.kind === 'peer')
    .sort((a, b) => rank(a.status.severity) - rank(b.status.severity))
)
const count = (severity: string) =>
  peers.value.filter((peer) => rank(peer.status.severity) === rank(severity)).length
const bytes = (value: number | null) => formatBytes(value ?? 0)
</script>

<template>
  <WidgetFrame
    :error="enabled.state.error ?? list.error"
    :loaded="enabled.state.data === false || list.empty !== null"
  >
    <p
      v-if="enabled.state.data === false"
      class="mb-0"
    >
      {{ $t('dashboard.wireguard.disabled') }}
    </p>
    <p
      v-else-if="peers.length === 0"
      class="mb-0"
    >
      {{ $t('dashboard.wireguard.empty') }}
    </p>
    <template v-else>
      <p class="text-body-small text-medium-emphasis mb-2">
        {{
          $t('dashboard.wireguard.summary', {
            online: count('success'),
            stale: count('warning'),
            offline: count('danger'),
          })
        }}
      </p>
      <v-table
        density="compact"
        class="mb-0"
      >
        <tbody>
          <tr
            v-for="peer in peers"
            :key="peer.id"
          >
            <th scope="row">
              <StatusDot :status="peer.status" />
              {{ peer.device }} | {{ peer.name }}
              <div class="text-body-small text-medium-emphasis font-weight-regular">
                {{ peer.allowedIps.join(', ') || '–' }}
              </div>
            </th>
            <td class="text-body-small">
              <template v-if="peer.handshake">
                <RelativeTime :time="peer.handshake" />
                <div>
                  {{
                    $t('dashboard.traffic', {
                      received: bytes(peer.received),
                      sent: bytes(peer.sent),
                    })
                  }}
                </div>
              </template>
            </td>
          </tr>
        </tbody>
      </v-table>
    </template>
  </WidgetFrame>
</template>
