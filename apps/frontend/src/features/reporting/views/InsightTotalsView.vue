<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import RefreshButton from '@/features/app/components/RefreshButton.vue'
import ChartFrame from '@/features/app/components/charts/ChartFrame.vue'
import { timeChart } from '@/features/app/components/charts/presets/timeChart'
import { isEmptySource } from '@/features/app/components/charts/timeSource'
import { insightTotalsSource } from '../adapters/insightTotals'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import InterfaceSelect from '../components/InterfaceSelect.vue'
import { isIp } from '@/features/app/validation/net'
import { formatBitrate, formatBytes, formatMeasure } from '@/lib/format'
import BarChart, { type Bar } from '../components/BarChart.vue'
import ChartGrid from '../components/ChartGrid.vue'
import FilterBar from '@/features/app/components/filter/FilterBar.vue'
import FilterField from '@/features/app/components/filter/FilterField.vue'
import InsightGate from '../components/InsightGate.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import ShowCount from '../components/ShowCount.vue'
import StatCards from '../components/StatCards.vue'
import { useInsightInterfaces } from '../composables/useInsightInterfaces'
import { useInsightStore } from '../stores/insight'
import {
  timesOf,
  useInsightTotalsStore,
  type InsightRange,
  type InsightSeries,
  type InsightTop,
} from '../stores/insightTotals'

const insight = useInsightStore()
const store = useInsightTotalsStore()
const interfaces = useInsightInterfaces()
const { t } = useTranslation()

const range = ref<InsightRange>('2h')
const ranges = computed((): { value: InsightRange; label: string }[] => [
  { value: '2h', label: t('reporting.insight.totals.ranges.hours_two') },
  { value: '8h', label: t('reporting.insight.totals.ranges.hours_eight') },
  { value: '24h', label: t('reporting.insight.totals.ranges.day') },
  { value: '7d', label: t('reporting.insight.totals.ranges.days_seven') },
  { value: '14d', label: t('reporting.insight.totals.ranges.days_fourteen') },
  { value: '30d', label: t('reporting.insight.totals.ranges.days_thirty') },
  { value: '60d', label: t('reporting.insight.totals.ranges.days_sixty') },
  { value: '90d', label: t('reporting.insight.totals.ranges.days_ninety') },
  { value: '182d', label: t('reporting.insight.totals.ranges.half_year') },
  { value: '1y', label: t('reporting.insight.totals.ranges.year') },
])
/** '' for all. */
const device = ref('')
const stacked = ref(false)
const lookUp = ref(false)
/** How many entries the rankings have. */
const count = ref('10')

/** Loads at once, as the gate finds out whether there is anything; it is no use only when off. */
const isOn = computed(() => insight.source.data?.isCollecting !== false)
const loadSeries = async () => {
  if (isOn.value) await store.series.load(range.value)
}
const loadTop = async () => {
  if (isOn.value) await store.top.load(range.value, device.value, lookUp.value, Number(count.value))
}
const loadInterfaces = async () => {
  if (!isOn.value) return
  const { from, to } = timesOf(range.value)
  await insight.active.load(from, to)
}
watch([isOn, range], loadInterfaces, { immediate: true })
watch([isOn, range], loadSeries, { immediate: true })
watch([isOn, range, device, lookUp, count], loadTop, { immediate: true })
const load = () => Promise.all([loadInterfaces(), loadSeries(), loadTop()])
const error = computed(
  () => insight.source.error ?? insight.active.error ?? store.series.error ?? store.top.error
)
/** Its own load failed, or it had not answered when the tab's did: then nothing, not "no data". */
const unanswered = (source: { data: unknown; error: unknown }) =>
  !!source.error || (!!error.value && source.data == null)
const retry = async () => {
  await insight.source.load()
  await load()
}

const stats = computed(() => {
  const top = store.top.data
  const show = (value: number | undefined, format: (value: number) => string) =>
    value === undefined ? undefined : format(value)
  return [
    {
      label: t('reporting.insight.totals.stats.packets_in'),
      value: show(top?.packets.in, formatMeasure),
    },
    {
      label: t('reporting.insight.totals.stats.packets_out'),
      value: show(top?.packets.out, formatMeasure),
    },
    {
      label: t('reporting.insight.totals.stats.bytes_in'),
      value: show(top?.bytes.in, formatBytes),
    },
    {
      label: t('reporting.insight.totals.stats.bytes_out'),
      value: show(top?.bytes.out, formatBytes),
    },
  ]
})

/** The interface chosen, or all of them in the app's order. */
const shownSeries = (all: InsightSeries[] = []) => {
  const rank = ({ device: id }: InsightSeries) => interfaces.devices.value.indexOf(id)
  return all
    .filter(({ device: id }) => !device.value || id === device.value)
    .sort((a, b) => rank(a) - rank(b))
}
const directionChart = (direction: 'in' | 'out') => {
  const data = store.series.data
  const source = insightTotalsSource(data?.times ?? [], shownSeries(data?.[direction]), {
    nameOf: interfaces.nameOf,
    slotOf: (name) => interfaces.colors.value.get(name) ?? 1,
  })
  return {
    option: timeChart(source, { stacked: stacked.value, format: formatBitrate }),
    empty: isEmptySource(source),
  }
}
const chartIn = computed(() => directionChart('in'))
const chartOut = computed(() => directionChart('out'))

const bars = (items: InsightTop['ports'] = []): Bar[] =>
  items.map(({ label, value }) => ({ label: label || t('reporting.common.other'), value }))
</script>

<template>
  <TabPage
    :error="error"
    :retry="retry"
  >
    <InsightGate>
      <FilterBar>
        <FilterField
          id="insight-range"
          :label="$t('reporting.insight.totals.filters.range')"
        >
          <OptionSelect
            id="insight-range"
            :model-value="range"
            :options="ranges"
            small
            @update:model-value="range = $event as InsightRange"
          />
        </FilterField>
        <FilterField
          id="insight-interface"
          :label="$t('reporting.common.interface')"
        >
          <InterfaceSelect
            id="insight-interface"
            v-model="device"
            :options="interfaces.optionsWith(device)"
            :placeholder="$t('reporting.common.all_interfaces')"
            small
          />
        </FilterField>
        <v-switch
          v-model="stacked"
          :label="$t('reporting.common.stacked')"
        />
        <v-switch
          v-model="lookUp"
          :label="$t('reporting.insight.totals.filters.reverse_lookup')"
        />
        <template #end>
          <RefreshButton
            :loading="store.series.loading || store.top.loading"
            @click="load"
          />
        </template>
      </FilterBar>
      <StatCards
        :stats="stats"
        :loading="store.top.loading"
        :failed="unanswered(store.top)"
      />
      <ChartGrid>
        <v-col>
          <ChartFrame
            :title="$t('reporting.insight.totals.charts.in')"
            :config="chartIn.option"
            :empty="chartIn.empty"
            :loading="store.series.loading"
            :failed="unanswered(store.series)"
          />
        </v-col>
        <v-col>
          <ChartFrame
            :title="$t('reporting.insight.totals.charts.out')"
            :config="chartOut.option"
            :empty="chartOut.empty"
            :loading="store.series.loading"
            :failed="unanswered(store.series)"
          />
        </v-col>
      </ChartGrid>
      <ShowCount
        id="insight-count"
        v-model="count"
        :unit="$t('reporting.insight.totals.entries')"
      />
      <ChartGrid>
        <v-col>
          <BarChart
            :title="$t('reporting.insight.totals.charts.ports')"
            :bars="bars(store.top.data?.ports)"
            :format="formatBytes"
            :loading="store.top.loading"
            :failed="unanswered(store.top)"
          />
        </v-col>
        <v-col>
          <BarChart
            :title="$t('reporting.insight.totals.charts.sources')"
            :bars="bars(store.top.data?.sources)"
            :format="formatBytes"
            :loading="store.top.loading"
            :failed="unanswered(store.top)"
          >
            <template #label="{ label }">
              <!-- Not a name looked up, nor "Other". -->
              <IpAddressLabel
                v-if="isIp(label)"
                :address="label"
                :context="{ name: 'address' }"
              />
              <template v-else>{{ label }}</template>
            </template>
          </BarChart>
        </v-col>
      </ChartGrid>
    </InsightGate>
  </TabPage>
</template>
