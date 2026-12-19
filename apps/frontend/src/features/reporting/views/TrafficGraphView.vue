<script setup lang="ts">
import { computed, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import LiveChart from '../components/LiveChart.vue'
import type { LiveSeries } from '../components/chart'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import InterfaceMultiselect from '@/features/app/components/interfaces/InterfaceMultiselect.vue'
import { useNetworkInterfaceColors } from '@/features/app/components/interfaces/useNetworkInterfaceColors'
import { formatBitrate } from '@/lib/format'
import ChartGrid from '../components/ChartGrid.vue'
import FilterBar from '@/features/app/components/filter/FilterBar.vue'
import FilterField from '@/features/app/components/filter/FilterField.vue'
import ReportingPage from '../components/ReportingPage.vue'
import { usePolling } from '../composables/usePolling'
import { useTrafficStore, type TrafficSample } from '../stores/traffic'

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

usePolling(
  () => store.pollRates(),
  () => Number(interval.value)
)
// The firewall measures for a few seconds, so this is seldom as fast.
usePolling(
  () => store.pollHosts(shown.value.map(({ id }) => id)),
  () => Math.max(1000, Number(interval.value))
)

const seriesOf = (samples: TrafficSample[], direction: 'in' | 'out') =>
  shown.value.map(
    ({ id, name }): LiveSeries => ({
      name,
      slot: colors.value.get(name) ?? 1,
      points: samples
        .filter((sample) => sample.interfaceId === id)
        .map((sample) => ({ time: sample.time, value: sample[direction], label: sample.address })),
    })
  )
const withTraffic = (series: LiveSeries[]) =>
  series.map((one) => ({ ...one, points: one.points.filter(({ value }) => value > 0) }))

const ratesIn = computed(() => seriesOf(store.rates, 'in'))
const ratesOut = computed(() => seriesOf(store.rates, 'out'))
const hostsIn = computed(() => withTraffic(seriesOf(store.hostRates, 'in')))
const hostsOut = computed(() => withTraffic(seriesOf(store.hostRates, 'out')))
/** The next values take an interval, and the firewall's time to answer. */
/** Rates need two measurements; hosts take a few seconds to measure. */
const isWaitingForRates = computed(() => store.rates.length === 0 && !store.error)
const isWaitingForHosts = computed(() => !store.hostsLoaded && !store.hostsError)
const delay = computed(() => Number(interval.value) + 500)
</script>

<template>
  <ReportingPage
    :error="store.error ?? store.hostsError"
    :retry="store.pollRates"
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
      <v-col>
        <LiveChart
          :title="$t('reporting.traffic.graph.charts.in')"
          :series="ratesIn"
          :loading="isWaitingForRates"
          :format="formatBitrate"
          :seconds="20"
          :delay="delay"
          :max="maximum(scaleIn)"
        />
      </v-col>
      <v-col>
        <LiveChart
          :title="$t('reporting.traffic.graph.charts.out')"
          :series="ratesOut"
          :loading="isWaitingForRates"
          :format="formatBitrate"
          :seconds="20"
          :delay="delay"
          :max="maximum(scaleOut)"
        />
      </v-col>
      <v-col>
        <LiveChart
          :title="$t('reporting.traffic.graph.charts.hosts_in')"
          :series="hostsIn"
          :loading="isWaitingForHosts"
          :format="formatBitrate"
          :seconds="40"
          :delay="0"
          dots
        />
      </v-col>
      <v-col>
        <LiveChart
          :title="$t('reporting.traffic.graph.charts.hosts_out')"
          :series="hostsOut"
          :loading="isWaitingForHosts"
          :format="formatBitrate"
          :seconds="40"
          :delay="0"
          dots
        />
      </v-col>
    </ChartGrid>
  </ReportingPage>
</template>
