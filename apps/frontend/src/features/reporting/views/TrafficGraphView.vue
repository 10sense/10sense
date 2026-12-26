<script setup lang="ts">
import { computed, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import { useBackgroundPoll } from '@/features/app/composables/useBackgroundPoll'
import ChartFrame from '@/features/app/components/charts/ChartFrame.vue'
import { liveChart } from '@/features/app/components/charts/presets/liveChart'
import { trafficSource } from '../adapters/trafficSamples'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import InterfaceMultiselect from '@/features/app/components/interfaces/InterfaceMultiselect.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import { formatBitrate } from '@/lib/format'
import ChartGrid from '../components/ChartGrid.vue'
import FilterBar from '@/features/app/components/filter/FilterBar.vue'
import FilterField from '@/features/app/components/filter/FilterField.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useTrafficStore } from '../stores/traffic'

const store = useTrafficStore()
const { t } = useTranslation()

const colors = useNetworkInterfaceColors(() => store.interfaces.map(({ name }) => name))
/** null: all of them. */
const picked = ref<string[] | null>(null)
const names = computed(() => store.interfaces.map(({ name }) => name))
const chosen = computed({
  get: () => picked.value ?? names.value,
  set: (value) => (picked.value = value),
})
const shown = computed(() => store.interfaces.filter(({ name }) => chosen.value.includes(name)))

const interval = ref('2000')
const intervals = computed(() => [
  { value: '500', label: t('reporting.traffic.graph.intervals.half_second') },
  ...[1, 2, 5, 10].map((count) => ({
    value: String(count * 1000),
    label: t('reporting.traffic.graph.intervals.seconds', { count }),
  })),
])

const scales = [1e7, 5e7, 1e8, 2.5e8, 5e8, 1e9, 2.5e9, 5e9, 1e10, 2.5e10, 5e10, 1e11]
const withScales = (auto: string) => [
  { value: '', label: auto },
  ...scales.map((bits) => ({ value: String(bits), label: formatBitrate(bits) })),
]
const scaleIn = ref('')
const scaleOut = ref('')
const maximum = (scale: string) => (scale ? Number(scale) : undefined)

// From the start of each: the charts get a sample every interval, as chosen.
const rates = useBackgroundPoll(
  () => store.pollRates(),
  () => Number(interval.value),
  { fromStart: true }
)
// The firewall measures for a few seconds, so this is seldom as fast.
const hosts = useBackgroundPoll(
  () => store.pollHosts(shown.value.map(({ id }) => id)),
  () => Math.max(1000, Number(interval.value)),
  { fromStart: true }
)

/**
 * Both, as the tab reports either one's failure: the polls at once, not a
 * request of its own, which a poll under way would replace.
 */
const retry = () => Promise.all([rates.restart(), hosts.restart()])

/** Rates need two measurements; hosts take a few seconds to measure. */
const isWaitingForRates = computed(() => store.rates.length === 0 && !store.error)
const isWaitingForHosts = computed(() => !store.hostsLoaded && !store.hostsError)
/** Also when the interfaces to measure did not load. */
const hostsFailed = computed(() => !!store.hostsError || (!!store.error && !store.hostsLoaded))
/**
 * The lines run an interval behind, as upstream, and the firewall's answer
 * time more (a value is stamped when it comes): the next comes before it shows.
 */
const delay = computed(() => Number(interval.value) + 500)
/** As upstream: a tick every 5 s, or every interval when that is longer. */
const step = computed(() => Math.max(5, Number(interval.value) / 1000))

const interfaces = computed(() =>
  shown.value.map(({ id, name }) => ({ id, name, colorSlot: colors.value.get(name) ?? 1 }))
)
const ratesChart = (direction: 'in' | 'out', scale: string) =>
  liveChart(trafficSource(store.rates, interfaces.value, direction), {
    seconds: 20,
    delay: delay.value,
    step: step.value,
    format: formatBitrate,
    max: maximum(scale),
  })
const hostsChart = (direction: 'in' | 'out') =>
  liveChart(trafficSource(store.hostRates, interfaces.value, direction, { hosts: true }), {
    seconds: 40,
    // A dot needs nothing after it: it shows when measured.
    delay: 0,
    step: step.value,
    format: formatBitrate,
    dots: true,
  })
const ratesIn = computed(() => ratesChart('in', scaleIn.value))
const ratesOut = computed(() => ratesChart('out', scaleOut.value))
const hostsIn = computed(() => hostsChart('in'))
const hostsOut = computed(() => hostsChart('out'))
</script>

<template>
  <TabPage
    :error="store.error ?? store.hostsError"
    :retry="retry"
  >
    <FilterBar>
      <FilterField
        id="traffic-interfaces"
        :label="$t('reporting.traffic.graph.filters.interfaces')"
      >
        <InterfaceMultiselect
          id="traffic-interfaces"
          v-model="chosen"
          width="16rem"
          :options="names"
          required
          small
          :placeholder="store.isLoaded ? '' : $t('common.loading')"
        />
      </FilterField>
      <FilterField
        id="traffic-interval"
        :label="$t('reporting.traffic.graph.filters.interval')"
      >
        <OptionSelect
          id="traffic-interval"
          v-model="interval"
          :options="intervals"
          small
        />
      </FilterField>
      <FilterField
        id="traffic-scale-in"
        :label="$t('reporting.traffic.graph.filters.scale_in')"
      >
        <OptionSelect
          id="traffic-scale-in"
          v-model="scaleIn"
          :options="withScales($t('reporting.traffic.graph.auto_in'))"
          small
        />
      </FilterField>
      <FilterField
        id="traffic-scale-out"
        :label="$t('reporting.traffic.graph.filters.scale_out')"
      >
        <OptionSelect
          id="traffic-scale-out"
          v-model="scaleOut"
          :options="withScales($t('reporting.traffic.graph.auto_out'))"
          small
        />
      </FilterField>
    </FilterBar>
    <ChartGrid>
      <!-- Until the first values, a placeholder; then the charts run, with or without traffic. -->
      <v-col>
        <ChartFrame
          :title="$t('reporting.traffic.graph.charts.in')"
          :config="ratesIn"
          :empty="isWaitingForRates"
          :loading="isWaitingForRates"
          :failed="!!store.error"
        />
      </v-col>
      <v-col>
        <ChartFrame
          :title="$t('reporting.traffic.graph.charts.out')"
          :config="ratesOut"
          :empty="isWaitingForRates"
          :loading="isWaitingForRates"
          :failed="!!store.error"
        />
      </v-col>
      <v-col>
        <ChartFrame
          :title="$t('reporting.traffic.graph.charts.hosts_in')"
          :config="hostsIn"
          :empty="isWaitingForHosts"
          :loading="isWaitingForHosts"
          :failed="hostsFailed"
        />
      </v-col>
      <v-col>
        <ChartFrame
          :title="$t('reporting.traffic.graph.charts.hosts_out')"
          :config="hostsOut"
          :empty="isWaitingForHosts"
          :loading="isWaitingForHosts"
          :failed="hostsFailed"
        />
      </v-col>
    </ChartGrid>
  </TabPage>
</template>
