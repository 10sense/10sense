<script setup lang="ts">
import { computed } from 'vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import { formatBytes } from '@/lib/format'
import { useIpsecServiceStore } from '@/features/vpn/ipsec/stores/service'
import { useIpsecSessionsStore } from '@/features/vpn/status/stores/ipsecSessions'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useGatedSlicePoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'

/**
 * IpsecTunnels.js: the phase 1 connections, connected first, with their
 * addresses, since when they are up and their traffic; each one can be
 * connected or disconnected.
 */
defineProps<WidgetProps>()

const { enabled } = useIpsecServiceStore()
const { list, act } = useIpsecSessionsStore()
useGatedSlicePoll(enabled.state, list)

const tunnels = computed(() =>
  [...list.rows].sort((a, b) => Number(b.connected) - Number(a.connected))
)
const online = computed(() => tunnels.value.filter((tunnel) => tunnel.connected).length)
const bytes = (value: number | null) => (value ? formatBytes(value) : '–')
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
      {{ $t('dashboard.ipsec.disabled') }}
    </p>
    <p
      v-else-if="tunnels.length === 0"
      class="mb-0"
    >
      {{ $t('dashboard.ipsec_tunnels.empty') }}
    </p>
    <template v-else>
      <p class="text-body-small text-medium-emphasis mb-2">
        {{
          $t('dashboard.ipsec_tunnels.summary', {
            total: tunnels.length,
            online,
            offline: tunnels.length - online,
          })
        }}
      </p>
      <v-table
        density="compact"
        class="mb-0"
      >
        <tbody>
          <tr
            v-for="tunnel in tunnels"
            :key="tunnel.id"
          >
            <th scope="row">
              <StatusDot :status="tunnel.status" />
              {{ tunnel.name }}
              <div class="text-body-small text-medium-emphasis font-weight-regular">
                {{ tunnel.localAddress }} | {{ tunnel.remoteAddress }}
              </div>
            </th>
            <td class="text-body-small">
              <template v-if="tunnel.installed">
                <div>
                  {{ $t('dashboard.ipsec_tunnels.installed') }}
                  <RelativeTime :time="tunnel.installed" />
                </div>
                <div>
                  {{
                    $t('dashboard.traffic', {
                      received: bytes(tunnel.bytesIn),
                      sent: bytes(tunnel.bytesOut),
                    })
                  }}
                </div>
              </template>
              <template v-else>{{ $t('dashboard.ipsec_tunnels.no_phase2') }}</template>
            </td>
            <td class="text-end">
              <v-btn
                size="small"
                variant="tonal"
                :loading="
                  act.running === `${tunnel.id}:${tunnel.connected ? 'disconnect' : 'connect'}`
                "
                :disabled="act.busy"
                @click="act.run(tunnel, tunnel.connected ? 'disconnect' : 'connect')"
              >
                {{
                  tunnel.connected
                    ? $t('dashboard.ipsec_tunnels.disconnect')
                    : $t('dashboard.ipsec_tunnels.connect')
                }}
              </v-btn>
            </td>
          </tr>
        </tbody>
      </v-table>
    </template>
  </WidgetFrame>
</template>
