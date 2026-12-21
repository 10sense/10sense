<script setup lang="ts">
import { computed, watch } from 'vue'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useWidgetPoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'
import { loadDnsmasqLeases } from './data'
import { readOption } from './options'
import { leasesOptions } from './schemas'
import LeaseTable from './LeaseTable.vue'

/** DnsmasqLeases.js: how much of the lease limit is taken, and the newest leases. */
const props = defineProps<WidgetProps>()

const { data, error, refresh } = useWidgetPoll(() =>
  loadDnsmasqLeases(Number(readOption(leasesOptions.leasesToShow, props.config.leasesToShow)))
)
// Upstream's configChanged: a new count shows at once.
watch(() => props.config.leasesToShow, refresh)

const percent = computed(() =>
  data.value ? Math.min(100, Math.round((data.value.total / data.value.max) * 100)) : 0
)
const color = computed(() =>
  percent.value >= 90 ? 'error' : percent.value >= 75 ? 'warning' : 'success'
)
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
        {{ $t('dashboard.dnsmasq_leases.disabled') }}
      </p>
      <p
        v-else-if="data.total === 0"
        class="mb-0"
      >
        {{ $t('dashboard.leases.empty') }}
      </p>
      <template v-else>
        <v-progress-linear
          :model-value="percent"
          :color="color"
          height="20"
          rounded
          class="mb-2"
        >
          <span class="text-body-small">
            {{
              $t('dashboard.dnsmasq_leases.usage', {
                percent,
                used: data.total,
                max: data.max,
              })
            }}
          </span>
        </v-progress-linear>
        <LeaseTable :leases="data.leases" />
      </template>
    </template>
  </WidgetFrame>
</template>
