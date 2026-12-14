<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import RefreshButton from '@/features/app/components/RefreshButton.vue'
import BarChart from '@/features/app/components/charts/BarChart.vue'
import TimeChart from '@/features/app/components/charts/TimeChart.vue'
import { formatDateTime, formatNumber, formatPercent } from '@/lib/format'
import ChartGrid from '../components/ChartGrid.vue'
import ReportingPage from '../components/ReportingPage.vue'
import ShowCount from '../components/ShowCount.vue'
import StatCards from '../components/StatCards.vue'
import UnboundChartControls from '../components/UnboundChartControls.vue'
import UnboundGate from '../components/UnboundGate.vue'
import {
  useUnboundOverviewStore,
  type DomainCount,
  type UnboundSpan,
} from '../stores/unboundOverview'

const store = useUnboundOverviewStore()
const { t } = useTranslation()

const querySpan = ref<string>('24')
const queryLog = ref(false)
const clientSpan = ref<string>('24')
const clientLog = ref(false)
const domains = ref('10')

const isOn = computed(() => store.enabled.data === true)
/** Unknown yet whether there is anything: the cards show placeholders. */
const isPending = computed(() => store.enabled.data == null && !store.enabled.error)
const loadQueries = async () => {
  if (isOn.value) await store.queries.load(querySpan.value as UnboundSpan)
}
const loadClients = async () => {
  if (isOn.value) await store.clients.load(clientSpan.value as UnboundSpan)
}
const loadTotals = async () => {
  if (isOn.value) await store.totals.load(domains.value)
}
watch([isOn, querySpan], loadQueries, { immediate: true })
watch([isOn, clientSpan], loadClients, { immediate: true })
watch([isOn, domains], loadTotals, { immediate: true })
const load = () => Promise.all([loadQueries(), loadClients(), loadTotals()])
const retry = async () => {
  await store.enabled.load()
  await load()
}
const isLoading = computed(
  () => store.queries.loading || store.clients.loading || store.totals.loading
)

const stats = computed(() => {
  const totals = store.totals.data
  const number = (value?: number) => (value === undefined ? undefined : formatNumber(value))
  const share = (percentage?: number) =>
    percentage === undefined ? undefined : formatPercent(percentage / 100)
  return [
    {
      label: t('reporting.unbound.overview.stats.total'),
      value: number(totals?.total),
      note: totals
        ? t('reporting.unbound.overview.stats.since', { date: formatDateTime(totals.since) })
        : undefined,
    },
    {
      label: t('reporting.unbound.overview.stats.resolved'),
      value: number(totals?.resolved.total),
      note: share(totals?.resolved.percentage),
    },
    {
      label: t('reporting.unbound.overview.stats.blocked'),
      value: number(totals?.blocked.total),
      note: share(totals?.blocked.percentage),
    },
    {
      label: t('reporting.unbound.overview.stats.blocklist_size'),
      value: number(totals?.blocklistSize),
    },
  ]
})

const querySeries = computed(() => {
  const data = store.queries.data
  return [
    {
      name: t('reporting.unbound.overview.series.total'),
      slot: 1,
      values: data?.total ?? [],
    },
    {
      name: t('reporting.unbound.overview.series.blocked'),
      slot: 2,
      values: data?.blocked ?? [],
    },
  ]
})
/** Clients may have the same name. */
const clientSeries = computed(() => {
  const clients = store.clients.data?.clients ?? []
  return clients.map(({ address, name, values }, i) => {
    const isTwice = clients.filter((other) => other.name === name).length > 1
    return {
      name: address ? (isTwice ? address : name) : t('reporting.common.other'),
      slot: i + 1,
      values,
    }
  })
})
const bars = (counts: DomainCount[] = []) =>
  counts.map(({ domain, total, percentage }) => ({
    label: domain,
    value: total,
    note: t('reporting.unbound.overview.domain_count', {
      total,
      share: formatPercent(percentage / 100),
    }),
  }))
</script>

<template>
  <ReportingPage
    page="unbound"
    :error="store.enabled.error ?? store.queries.error ?? store.clients.error ?? store.totals.error"
    :retry="retry"
  >
    <template
      v-if="isOn"
      #actions
    >
      <RefreshButton
        :loading="isLoading"
        @click="load"
      />
    </template>
    <UnboundGate>
      <StatCards
        :stats="stats"
        :loading="store.totals.loading || isPending"
      />
      <ChartGrid>
        <TimeChart
          :title="$t('reporting.unbound.overview.charts.queries')"
          :times="store.queries.data?.times ?? []"
          :series="querySeries"
          :logarithmic="queryLog"
          :loading="store.queries.loading || isPending"
        >
          <template #controls>
            <UnboundChartControls
              id="unbound-query-span"
              v-model:span="querySpan"
              v-model:logarithmic="queryLog"
            />
          </template>
        </TimeChart>
        <TimeChart
          :title="$t('reporting.unbound.overview.charts.clients')"
          :times="store.clients.data?.times ?? []"
          :series="clientSeries"
          :stacked="!clientLog"
          :logarithmic="clientLog"
          :loading="store.clients.loading || isPending"
        >
          <template #controls>
            <UnboundChartControls
              id="unbound-client-span"
              v-model:span="clientSpan"
              v-model:logarithmic="clientLog"
            />
          </template>
        </TimeChart>
      </ChartGrid>
      <ShowCount
        id="unbound-domains"
        v-model="domains"
        :unit="$t('reporting.unbound.overview.domains')"
      />
      <ChartGrid>
        <BarChart
          :title="$t('reporting.unbound.overview.charts.passed')"
          :bars="bars(store.totals.data?.passedDomains)"
          :format="formatNumber"
          :loading="store.totals.loading || isPending"
        />
        <BarChart
          :title="$t('reporting.unbound.overview.charts.blocked')"
          :bars="bars(store.totals.data?.blockedDomains)"
          :format="formatNumber"
          :loading="store.totals.loading || isPending"
        />
      </ChartGrid>
    </UnboundGate>
  </ReportingPage>
</template>
