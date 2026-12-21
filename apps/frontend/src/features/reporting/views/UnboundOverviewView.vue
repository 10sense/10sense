<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useTranslation } from 'i18next-vue'
import ChartFrame from '@/features/app/components/charts/ChartFrame.vue'
import { ranking, rankingHeight } from '@/features/app/components/charts/presets/ranking'
import { timeChart } from '@/features/app/components/charts/presets/timeChart'
import { isEmptyCategories } from '@/features/app/components/charts/categorySource'
import { isEmptySource } from '@/features/app/components/charts/timeSource'
import { unboundClientsSource } from '../adapters/unboundClients'
import { unboundDomainsSource } from '../adapters/unboundDomains'
import { unboundQueriesSource } from '../adapters/unboundQueries'
import { formatDateTime, formatNumber, formatPercent } from '@/lib/format'
import ChartGrid from '../components/ChartGrid.vue'
import FilterBar from '@/features/app/components/filter/FilterBar.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import ShowCount from '../components/ShowCount.vue'
import StatCards from '../components/StatCards.vue'
import UnboundChartControls from '../components/UnboundChartControls.vue'
import UnboundGate from '../components/UnboundGate.vue'
import { usePolling } from '../composables/usePolling'
import { useUnboundOverviewStore, type DomainCount } from '../stores/unboundOverview'

const store = useUnboundOverviewStore()
const { t } = useTranslation()

const { querySpan, clientSpan, domains, isOn } = storeToRefs(store)
const queryLog = ref(false)
const clientLog = ref(false)

/** Unknown yet whether there is anything: the cards show placeholders. */
const isPending = computed(() => store.enabled.data == null && !store.enabled.error)
watch([isOn, querySpan], store.loadQueries, { immediate: true })
watch([isOn, clientSpan], store.loadClients, { immediate: true })
watch([isOn, domains], store.loadTotals, { immediate: true })
/** The query and client charts scroll with the clock, read again every few seconds. */
const live = ref(true)
const LIVE_INTERVAL = 10_000
usePolling(async () => {
  if (live.value) await store.refreshCharts()
}, LIVE_INTERVAL)
/** A span of hours, scrolling or standing still; a pixel is minutes, so once a second will do. */
const liveTime = (span: string) => ({
  seconds: Number(span) * 3600,
  delay: 0,
  frameRate: 1,
  paused: !live.value,
})

const retry = async () => {
  await store.enabled.load()
  await store.loadOverview()
}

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

const queryChart = computed(() => {
  const source = unboundQueriesSource(store.queries.data ?? { times: [], total: [], blocked: [] }, {
    total: t('reporting.unbound.overview.series.total'),
    blocked: t('reporting.unbound.overview.series.blocked'),
  })
  return {
    option: timeChart(source, {
      logarithmic: queryLog.value,
      format: formatNumber,
      live: liveTime(querySpan.value),
    }),
    empty: isEmptySource(source),
  }
})
const clientChart = computed(() => {
  const source = unboundClientsSource(
    store.clients.data ?? { times: [], clients: [] },
    t('reporting.common.other')
  )
  return {
    option: timeChart(source, {
      stacked: !clientLog.value,
      logarithmic: clientLog.value,
      format: formatNumber,
      live: liveTime(clientSpan.value),
    }),
    empty: isEmptySource(source),
  }
})
const domainsChart = (name: string, domains: DomainCount[] = []) => {
  const source = unboundDomainsSource(domains, {
    name,
    note: ({ total, percentage }) =>
      t('reporting.unbound.overview.domain_count', {
        total,
        share: formatPercent(percentage / 100),
      }),
  })
  return {
    option: ranking(source),
    height: rankingHeight(source),
    empty: isEmptyCategories(source),
  }
}
const passedChart = computed(() =>
  domainsChart(t('reporting.unbound.overview.charts.passed'), store.totals.data?.passedDomains)
)
const blockedChart = computed(() =>
  domainsChart(t('reporting.unbound.overview.charts.blocked'), store.totals.data?.blockedDomains)
)
</script>

<template>
  <TabPage
    :error="store.enabled.error ?? store.queries.error ?? store.clients.error ?? store.totals.error"
    :retry="retry"
  >
    <UnboundGate>
      <StatCards
        :stats="stats"
        :loading="store.totals.loading || isPending"
      />
      <FilterBar>
        <template #end>
          <v-switch
            v-model="live"
            :label="$t('reporting.common.live')"
          />
        </template>
      </FilterBar>
      <ChartGrid>
        <v-col>
          <ChartFrame
            :title="$t('reporting.unbound.overview.charts.queries')"
            :config="queryChart.option"
            :empty="queryChart.empty"
            :loading="(store.queries.loading && !store.isRefreshing) || isPending"
          >
            <template #controls>
              <UnboundChartControls
                id="unbound-query-span"
                v-model:span="querySpan"
                v-model:logarithmic="queryLog"
              />
            </template>
          </ChartFrame>
        </v-col>
        <v-col>
          <ChartFrame
            :title="$t('reporting.unbound.overview.charts.clients')"
            :config="clientChart.option"
            :empty="clientChart.empty"
            :loading="(store.clients.loading && !store.isRefreshing) || isPending"
          >
            <template #controls>
              <UnboundChartControls
                id="unbound-client-span"
                v-model:span="clientSpan"
                v-model:logarithmic="clientLog"
              />
            </template>
          </ChartFrame>
        </v-col>
      </ChartGrid>
      <ShowCount
        id="unbound-domains"
        v-model="domains"
        :unit="$t('reporting.unbound.overview.domains')"
      />
      <ChartGrid>
        <v-col>
          <ChartFrame
            :title="$t('reporting.unbound.overview.charts.passed')"
            :config="passedChart.option"
            :height="passedChart.height"
            :empty="passedChart.empty"
            :loading="store.totals.loading || isPending"
          />
        </v-col>
        <v-col>
          <ChartFrame
            :title="$t('reporting.unbound.overview.charts.blocked')"
            :config="blockedChart.option"
            :height="blockedChart.height"
            :empty="blockedChart.empty"
            :loading="store.totals.loading || isPending"
          />
        </v-col>
      </ChartGrid>
    </UnboundGate>
  </TabPage>
</template>
