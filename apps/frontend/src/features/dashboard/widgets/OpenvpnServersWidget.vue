<script setup lang="ts">
import { computed } from 'vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import { formatBytes } from '@/lib/format'
import { useOpenvpnSessionsStore } from '@/features/vpn/status/stores/openvpnSessions'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useSlicePoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'

/**
 * OpenVPNServers.js: the client instances, i.e. this firewall's connections to
 * other servers, with the server's address and, while up, the tunnel's.
 */
defineProps<WidgetProps>()

const { list } = useOpenvpnSessionsStore()
useSlicePoll(list)

// An instance that is not running is the one offered a start (the store's `stopped`).
const connections = computed(() =>
  list.rows
    .filter((row) => !row.isClient && row.role === 'client')
    .map((row) => ({ ...row, up: !row.actions.includes('start') }))
)
const bytes = (value: number | null) => formatBytes(value ?? 0)
</script>

<template>
  <WidgetFrame
    :error="list.error"
    :loaded="list.empty !== null"
  >
    <p
      v-if="connections.length === 0"
      class="mb-0"
    >
      {{ $t('dashboard.openvpn_servers.empty') }}
    </p>
    <v-table
      v-else
      density="compact"
      class="mb-0"
    >
      <tbody>
        <tr
          v-for="connection in connections"
          :key="connection.id"
        >
          <th scope="row">
            <StatusDot :status="connection.status" />
            {{ connection.name }}
            <div class="text-body-small text-medium-emphasis font-weight-regular">
              {{ connection.realAddress }}
            </div>
          </th>
          <td
            v-if="connection.up"
            class="text-body-small"
          >
            {{ connection.virtualAddress }}
            <div>
              <RelativeTime
                v-if="connection.connectedAt"
                :time="connection.connectedAt"
              />
              <template v-else>{{ connection.connectedSince }}</template>
            </div>
            <div>
              {{
                $t('dashboard.traffic', {
                  received: bytes(connection.received),
                  sent: bytes(connection.sent),
                })
              }}
            </div>
          </td>
          <td v-else />
        </tr>
      </tbody>
    </v-table>
  </WidgetFrame>
</template>
