<script setup lang="ts">
import { computed } from 'vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import { useIpsecServiceStore } from '@/features/vpn/ipsec/stores/service'
import { useIpsecLeasesStore } from '@/features/vpn/status/stores/ipsecLeases'
import { states } from '@/features/vpn/status/stores/values'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useGatedSlicePoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'

/** IpsecLeases.js: the users of the address pools, online first, with their addresses. */
defineProps<WidgetProps>()

const { enabled } = useIpsecServiceStore()
const { list } = useIpsecLeasesStore()
useGatedSlicePoll(enabled.state, list, 4)

const users = computed(() => {
  const byUser = new Map<string, { user: string; online: boolean; addresses: string[] }>()
  for (const lease of list.rows) {
    const user = byUser.get(lease.user) ?? { user: lease.user, online: false, addresses: [] }
    user.online ||= lease.online
    user.addresses.push(lease.address)
    byUser.set(lease.user, user)
  }
  return [...byUser.values()].sort((a, b) => Number(b.online) - Number(a.online))
})
const online = computed(() => users.value.filter((user) => user.online).length)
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
      v-else-if="users.length === 0"
      class="mb-0"
    >
      {{ $t('dashboard.ipsec_leases.empty') }}
    </p>
    <template v-else>
      <p class="text-body-small text-medium-emphasis mb-2">
        {{
          $t('dashboard.ipsec_leases.summary', {
            total: users.length,
            online,
            offline: users.length - online,
          })
        }}
      </p>
      <v-table
        density="compact"
        class="mb-0"
      >
        <tbody>
          <tr
            v-for="user in users"
            :key="user.user"
          >
            <th scope="row">
              <StatusDot :status="user.online ? states.online : states.offline" />
              {{ user.user }}
            </th>
            <td>{{ user.addresses.join(', ') }}</td>
          </tr>
        </tbody>
      </v-table>
    </template>
  </WidgetFrame>
</template>
