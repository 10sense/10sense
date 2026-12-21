<script setup lang="ts">
import { computed } from 'vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import { formatBytes } from '@/lib/format'
import {
  useOpenvpnSessionsStore,
  type OpenvpnSession,
} from '@/features/vpn/status/stores/openvpnSessions'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useSlicePoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'

/**
 * OpenVPNClients.js: each server instance with the clients connected to it,
 * the busiest first; each client can be disconnected.
 */
defineProps<WidgetProps>()

const { list, act } = useOpenvpnSessionsStore()
useSlicePoll(list)

const traffic = (session: OpenvpnSession) => (session.sent ?? 0) + (session.received ?? 0)

const servers = computed(() =>
  list.rows
    .filter((row) => !row.isClient && row.role === 'server')
    .map((server) => ({
      server,
      clients: list.rows
        .filter((row) => row.isClient && row.instance === server.instance)
        .sort((a, b) => traffic(b) - traffic(a)),
    }))
)
const bytes = (value: number | null) => formatBytes(value ?? 0)
</script>

<template>
  <WidgetFrame
    :error="list.error"
    :loaded="list.empty !== null"
  >
    <p
      v-if="servers.length === 0"
      class="mb-0"
    >
      {{ $t('dashboard.openvpn_clients.empty') }}
    </p>
    <template
      v-for="{ server, clients } in servers"
      v-else
      :key="server.id"
    >
      <h3 class="text-title-small mt-2 mb-1">
        {{ $t('dashboard.openvpn_clients.server', { name: server.name, count: clients.length }) }}
      </h3>
      <v-table
        v-if="clients.length > 0"
        density="compact"
        class="mb-0"
      >
        <tbody>
          <tr
            v-for="client in clients"
            :key="client.id"
          >
            <th scope="row">
              <StatusDot :status="client.status" />
              {{ client.commonName }}
              <div class="text-body-small text-medium-emphasis font-weight-regular">
                {{
                  [client.realAddress, client.virtualAddress, client.virtualIpv6]
                    .filter(Boolean)
                    .join(' | ')
                }}
              </div>
            </th>
            <td class="text-body-small">
              <RelativeTime
                v-if="client.connectedAt"
                :time="client.connectedAt"
              />
              <template v-else>{{ client.connectedSince }}</template>
              <div>
                {{
                  $t('dashboard.traffic', {
                    received: bytes(client.received),
                    sent: bytes(client.sent),
                  })
                }}
              </div>
            </td>
            <td class="text-end">
              <v-btn
                size="small"
                variant="tonal"
                :loading="act.running === `${client.id}:kill`"
                :disabled="act.busy"
                @click="act.run(client, 'kill')"
              >
                {{ $t('dashboard.openvpn_clients.kill') }}
              </v-btn>
            </td>
          </tr>
        </tbody>
      </v-table>
    </template>
  </WidgetFrame>
</template>
