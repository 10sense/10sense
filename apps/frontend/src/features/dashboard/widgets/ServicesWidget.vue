<script setup lang="ts">
import { computed } from 'vue'
import ServiceControls from '@/features/app/components/ServiceControls.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import { serviceStatus } from '@/features/services/status/serviceStatus'
import { useServicesStatusStore } from '@/features/services/status/stores/services'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useSlicePoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'

/** Services.js: every service, by description, with its start, restart and stop. */
defineProps<WidgetProps>()

const { list, controlOf } = useServicesStatusStore()
useSlicePoll(list)

const rows = computed(() =>
  [...list.rows].sort((a, b) => a.description.localeCompare(b.description))
)
</script>

<template>
  <WidgetFrame
    :error="list.error"
    :loaded="list.empty !== null"
  >
    <p
      v-if="list.empty"
      class="mb-0"
    >
      {{ $t('services.status.empty') }}
    </p>
    <v-table
      v-else
      density="compact"
      class="mb-0"
    >
      <caption class="d-sr-only">
        {{
          $t('services.status.caption')
        }}
      </caption>
      <tbody>
        <tr
          v-for="row in rows"
          :key="row.id"
        >
          <th
            scope="row"
            class="font-weight-regular"
          >
            <StatusDot :status="serviceStatus(row)" />
            {{ row.description || row.name }}
          </th>
          <td class="text-end">
            <ServiceControls
              class="justify-end"
              :control="controlOf(row)"
              :locked="row.locked"
              :name="row.description || row.name"
            />
          </td>
        </tr>
      </tbody>
    </v-table>
  </WidgetFrame>
</template>
