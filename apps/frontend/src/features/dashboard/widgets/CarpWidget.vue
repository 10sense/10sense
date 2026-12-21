<script setup lang="ts">
import { computed } from 'vue'
import { carpStateIcon } from '@/features/interfaces/vips/carpState'
import { useVipStatusStore, type VipStatus } from '@/features/interfaces/vips/stores/vipStatus'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useSlicePoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'

/**
 * Carp.js: one row per interface and VHID, its CARP address first and the IP
 * aliases on the same VHID after it, each with its state.
 */
defineProps<WidgetProps>()

const { list } = useVipStatusStore()
useSlicePoll(list)

const groups = computed(() => {
  const byVhid = new Map<string, { carp?: VipStatus; aliases: VipStatus[] }>()
  for (const row of list.rows) {
    const key = `${row.interfaceName}_${row.vhidNumber}`
    const group = byVhid.get(key) ?? { aliases: [] }
    if (row.mode === 'carp') group.carp = row
    else group.aliases.push(row)
    byVhid.set(key, group)
  }
  // As upstream: aliases without their CARP address are left out.
  return [...byVhid.entries()].flatMap(([key, { carp, aliases }]) =>
    carp ? [{ key, carp, addresses: [carp, ...aliases] }] : []
  )
})
</script>

<template>
  <WidgetFrame
    :error="list.error"
    :loaded="list.empty !== null"
  >
    <p
      v-if="groups.length === 0"
      class="mb-0"
    >
      {{ $t('dashboard.carp.empty') }}
    </p>
    <v-table
      v-else
      density="compact"
      class="mb-0"
    >
      <tbody>
        <tr
          v-for="group in groups"
          :key="group.key"
        >
          <th
            scope="row"
            class="font-weight-regular"
          >
            {{
              $t('dashboard.carp.vhid', {
                name: group.carp.interfaceName,
                vhid: group.carp.vhidNumber,
              })
            }}
          </th>
          <td>
            <div
              v-for="address in group.addresses"
              :key="address.id"
            >
              <v-icon
                :icon="carpStateIcon(address.status).icon"
                :class="carpStateIcon(address.status).class"
                size="small"
                aria-hidden="true"
              />
              {{ address.statusText }}
              {{ address.address }}
              <span class="text-medium-emphasis">{{
                address.mode === 'carp' ? $t('dashboard.carp.carp') : $t('dashboard.carp.alias')
              }}</span>
            </div>
          </td>
        </tr>
      </tbody>
    </v-table>
  </WidgetFrame>
</template>
