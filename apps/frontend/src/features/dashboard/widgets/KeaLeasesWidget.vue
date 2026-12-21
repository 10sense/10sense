<script setup lang="ts">
import { watch } from 'vue'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useWidgetPoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'
import { loadKeaLeases } from './data'
import { readOption } from './options'
import { leasesOptions } from './schemas'
import LeaseTable from './LeaseTable.vue'

/** KeaLeases.js: the newest leases of both address families, and how many there are. */
const props = defineProps<WidgetProps>()

const { data, error, refresh } = useWidgetPoll(() =>
  loadKeaLeases(Number(readOption(leasesOptions.leasesToShow, props.config.leasesToShow)))
)
// Upstream's configChanged: a new count shows at once.
watch(() => props.config.leasesToShow, refresh)
</script>

<template>
  <WidgetFrame
    :error="error"
    :loaded="data !== null"
  >
    <template v-if="data">
      <p
        v-if="data.disabled"
        class="mb-0"
      >
        {{ $t('dashboard.kea_leases.disabled') }}
      </p>
      <p
        v-else-if="data.total === 0"
        class="mb-0"
      >
        {{ $t('dashboard.leases.empty') }}
      </p>
      <template v-else>
        <p class="text-body-small text-medium-emphasis mb-2">
          {{
            $t('dashboard.kea_leases.summary', {
              active: data.active,
              inactive: data.inactive,
              total: data.total,
            })
          }}
        </p>
        <LeaseTable :leases="data.leases" />
      </template>
    </template>
  </WidgetFrame>
</template>
