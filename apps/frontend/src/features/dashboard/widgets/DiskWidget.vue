<script setup lang="ts">
import { computed } from 'vue'
import { formatBytes } from '@/lib/format'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useWidgetPoll } from '../composables/useWidgetPoll'
import { useTile, type WidgetProps } from './tile'
import { loadDisks } from './data'
import UsageGauge from './UsageGauge.vue'

/**
 * Disk.js: the root file system as a gauge; from three columns wide, a bar
 * per mounted file system. Upstream scales the bars to the largest one; here
 * each is its own share, which tells how full it is.
 */
defineProps<WidgetProps>()

/** Upstream's detailedBreakpoint. */
const DETAILED_COLUMNS = 3

const { data, error } = useWidgetPoll(loadDisks, 300)
const { columns } = useTile()

const root = computed(() => data.value?.find((disk) => disk.mountpoint === '/'))
const detailed = computed(() => columns.value >= DETAILED_COLUMNS)
</script>

<template>
  <WidgetFrame
    :error="error"
    :loaded="data !== null"
  >
    <template v-if="detailed">
      <div
        v-for="disk in data"
        :key="disk.mountpoint"
        class="mb-2"
      >
        <div class="d-flex text-body-small">
          <span class="me-auto">{{ disk.mountpoint }} [{{ disk.type }}]</span>
          <span class="text-medium-emphasis">
            {{
              $t('dashboard.gauge.amount', {
                used: formatBytes(disk.used),
                total: formatBytes(disk.total),
              })
            }}
          </span>
        </div>
        <v-progress-linear
          :model-value="disk.percent"
          color="data-2"
          height="8"
          rounded
          :aria-label="disk.mountpoint"
        />
      </div>
    </template>
    <UsageGauge
      v-else-if="root"
      :label="$t('dashboard.disk.title')"
      :parts="[{ label: $t('dashboard.gauge.used'), value: root.used }]"
      :total="root.total"
      :share="root.percent / 100"
      :format="formatBytes"
    />
  </WidgetFrame>
</template>
