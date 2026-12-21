<script setup lang="ts">
import { computed } from 'vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import type { RowStatus } from '@/features/app/components/table/status'
import { useMonitStatusStore } from '@/features/services/monit/stores/status'
import { text } from '@shared/i18n/message'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useSlicePoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'

/** Monit.js: each service Monit checks, green when it is OK, red otherwise. */
defineProps<WidgetProps>()

const store = useMonitStatusStore()
useSlicePoll(store.report)

const services = computed(() =>
  store.rows.map((service) => ({
    ...service,
    dot: {
      severity: service.status === 'OK' ? 'success' : 'danger',
      label: text(service.status),
    } satisfies RowStatus,
  }))
)
</script>

<template>
  <WidgetFrame
    :error="store.report.error"
    :loaded="store.report.data !== null"
  >
    <p
      v-if="store.report.data?.running === false"
      class="mb-0"
    >
      {{ $t('dashboard.monit.disabled') }}
    </p>
    <p
      v-else-if="services.length === 0"
      class="mb-0"
    >
      {{ $t('dashboard.monit.empty') }}
    </p>
    <v-table
      v-else
      density="compact"
      class="mb-0"
    >
      <tbody>
        <tr
          v-for="service in services"
          :key="`${service.type}-${service.name}`"
        >
          <th scope="row">
            <StatusDot :status="service.dot" />
            {{ service.name }}
          </th>
          <td class="text-body-small text-medium-emphasis">{{ service.type }}</td>
        </tr>
      </tbody>
    </v-table>
  </WidgetFrame>
</template>
