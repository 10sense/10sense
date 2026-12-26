<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import AsyncStateFeedback from '@/features/app/components/AsyncStateFeedback.vue'
import PlaceholderCard from '@/features/app/components/PlaceholderCard.vue'
import RefreshButton from '@/features/app/components/RefreshButton.vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import { useBackgroundPoll } from '@/features/app/composables/useBackgroundPoll'
import { formatDateTime, formatDuration, formatNumber } from '@/lib/format'
import type { ThreadStats } from '@shared/zod/services/unbound.dto'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import UnboundGate from '../components/UnboundGate.vue'
import { useUnboundStatisticsStore } from '../stores/statistics'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'

/** Unbound's counters, in total and per thread; refreshed on request or every 10 s. */
const { stats } = useUnboundStatisticsStore()
const { t } = useTranslation()
onMounted(() => void stats.load())

const auto = ref(false)
useBackgroundPoll(() => stats.loadQuietly(), 10_000, { enabled: auto })

const count = (value: string) => (value === '' ? '–' : formatNumber(Number(value)))
const seconds = (value: string) =>
  value === '' ? '–' : t('services.unbound.statistics.seconds', { value: Number(value) })

/** The rows of the table: a counter and how to read it from a column's stats. */
const counters = computed(
  (): { id: string; label: string; value: (s: ThreadStats) => string }[] => [
    {
      id: 'queries',
      label: t('services.unbound.statistics.counters.queries'),
      value: (s) => count(s.num.queries),
    },
    {
      id: 'cachehits',
      label: t('services.unbound.statistics.counters.cachehits'),
      value: (s) => count(s.num.cachehits),
    },
    {
      id: 'cachemiss',
      label: t('services.unbound.statistics.counters.cachemiss'),
      value: (s) => count(s.num.cachemiss),
    },
    {
      id: 'prefetch',
      label: t('services.unbound.statistics.counters.prefetch'),
      value: (s) => count(s.num.prefetch),
    },
    {
      id: 'expired',
      label: t('services.unbound.statistics.counters.expired'),
      value: (s) => count(s.num.expired),
    },
    {
      id: 'recursivereplies',
      label: t('services.unbound.statistics.counters.recursivereplies'),
      value: (s) => count(s.num.recursivereplies),
    },
    {
      id: 'ratelimited',
      label: t('services.unbound.statistics.counters.ratelimited'),
      value: (s) => count(s.num.queries_ip_ratelimited),
    },
    {
      id: 'recursion_avg',
      label: t('services.unbound.statistics.counters.recursion_avg'),
      value: (s) => seconds(s.recursion.time.avg),
    },
    {
      id: 'recursion_median',
      label: t('services.unbound.statistics.counters.recursion_median'),
      value: (s) => seconds(s.recursion.time.median),
    },
    {
      id: 'queue_avg',
      label: t('services.unbound.statistics.counters.queue_avg'),
      value: (s) => count(s.requestlist.avg),
    },
    {
      id: 'queue_max',
      label: t('services.unbound.statistics.counters.queue_max'),
      value: (s) => count(s.requestlist.max),
    },
    {
      id: 'queue_overwritten',
      label: t('services.unbound.statistics.counters.queue_overwritten'),
      value: (s) => count(s.requestlist.overwritten),
    },
    {
      id: 'queue_exceeded',
      label: t('services.unbound.statistics.counters.queue_exceeded'),
      value: (s) => count(s.requestlist.exceeded),
    },
    {
      id: 'queue_all',
      label: t('services.unbound.statistics.counters.queue_all'),
      value: (s) => count(s.requestlist.current.all),
    },
    {
      id: 'queue_user',
      label: t('services.unbound.statistics.counters.queue_user'),
      value: (s) => count(s.requestlist.current.user),
    },
    {
      id: 'tcpusage',
      label: t('services.unbound.statistics.counters.tcpusage'),
      value: (s) => count(s.tcpusage),
    },
  ]
)
</script>

<template>
  <TabPage>
    <UnboundGate />
    <LoadErrorNotice :error="stats.error">
      <AsyncStateFeedback
        :loading="stats.loading"
        :has-data="stats.data !== null"
      >
        <template #placeholder><PlaceholderCard :rows="1" /></template>
        <section
          v-if="stats.data"
          class="border rounded pa-4 mb-3"
          :aria-label="$t('services.unbound.statistics.time.title')"
        >
          <FactList :columns="4">
            <FactItem :label="$t('services.unbound.statistics.time.now')">{{
              formatDateTime(stats.data.now)
            }}</FactItem>
            <FactItem :label="$t('services.unbound.statistics.time.started')">
              <RelativeTime :time="stats.data.now - stats.data.uptime * 1000" />
            </FactItem>
            <FactItem :label="$t('services.unbound.statistics.time.uptime')">{{
              formatDuration(stats.data.uptime)
            }}</FactItem>
            <FactItem :label="$t('services.unbound.statistics.time.elapsed')">
              {{
                $t('services.unbound.statistics.time.elapsed_value', {
                  duration: formatDuration(stats.data.elapsed),
                })
              }}
            </FactItem>
          </FactList>
        </section>
      </AsyncStateFeedback>
    </LoadErrorNotice>
    <div
      v-if="stats.data"
      class="d-flex justify-end align-center ga-3 mb-3"
    >
      <v-switch
        id="unbound-statistics-auto"
        v-model="auto"
        class="mb-0"
        role="switch"
        :label="$t('services.unbound.statistics.auto_refresh')"
      />
      <RefreshButton
        :loading="stats.loading"
        @click="stats.load()"
      />
    </div>
    <AsyncStateFeedback
      v-if="!stats.error"
      :loading="stats.loading"
      :has-data="stats.data !== null"
    >
      <template #placeholder><PlaceholderCard :rows="5" /></template>
      <section
        v-if="stats.data"
        class="border rounded pa-4 mb-3"
      >
        <h2 class="text-title-large font-weight-semibold mb-3">
          {{ $t('services.unbound.statistics.threads.title') }}
        </h2>
        <v-table class="mb-0">
          <caption class="d-sr-only">
            {{
              $t('services.unbound.statistics.threads.caption')
            }}
          </caption>
          <thead>
            <tr>
              <th scope="col">{{ $t('services.unbound.statistics.threads.counter') }}</th>
              <th
                v-for="column in stats.data.columns"
                :key="column.id"
                scope="col"
                class="text-end"
              >
                {{
                  column.thread === null
                    ? $t('services.unbound.statistics.threads.total')
                    : $t('services.unbound.statistics.threads.thread', { number: column.thread })
                }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="counter in counters"
              :key="counter.id"
            >
              <th
                scope="row"
                class="font-weight-regular"
              >
                {{ counter.label }}
              </th>
              <td
                v-for="column in stats.data.columns"
                :key="column.id"
                class="text-end text-no-wrap"
              >
                {{ counter.value(column.stats) }}
              </td>
            </tr>
          </tbody>
        </v-table>
      </section>
    </AsyncStateFeedback>
  </TabPage>
</template>
