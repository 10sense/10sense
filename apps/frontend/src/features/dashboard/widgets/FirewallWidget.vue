<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import { i18next } from '@shared/i18n'
import { formatNumber } from '@/lib/format'
import ChartView from '@/features/app/components/charts/ChartView.vue'
import { categorySource } from '@/features/app/components/charts/categorySource'
import { pie } from '@/features/app/components/charts/presets/pie'
import { actionColor, hostPort } from '@/features/firewall/logFiles/liveFilter'
import { useLiveLogStore } from '@/features/firewall/logFiles/stores/liveLog'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useWidgetTick } from '../composables/useWidgetPoll'
import { useTile, WIDE_COLUMNS, type WidgetProps } from './tile'
import { readOption } from './options'
import { firewallOptions } from './schemas'

/**
 * Firewall.js: the newest entries of the filter log and how often each rule
 * matched, as tables when the tile is wide; else a donut of the rules.
 * Upstream counts the entries of its stream since the tile opened; these are
 * counted over the entries the Live View keeps (the newest thousand).
 */
const props = defineProps<WidgetProps>()

/** Upstream's rotation: rows in each table. */
const ROWS = 5
/** Upstream's poll of the log on the Live View is about as often. */
const POLL_SECONDS = 2

const { t } = useTranslation()
const store = useLiveLogStore()
useWidgetTick(async () => {
  await store.poll()
  return !store.error
}, POLL_SECONDS)
onMounted(() => void store.interfaces.load())

const { columns } = useTile()
const wide = computed(() => columns.value >= WIDE_COLUMNS)

const interfaceName = (device = '') => store.interfaces.data?.[device] ?? device
const clock = computed(() => new Intl.DateTimeFormat(i18next.language, { timeStyle: 'short' }))

const latest = computed(() => store.entries.slice(0, ROWS))

/** The rules that matched, the most often first. */
const rules = computed(() => {
  const byRule = new Map<
    string,
    { rid: string; label: string; action: string; iface: string; count: number }
  >()
  for (const { fields } of store.entries) {
    const rid = fields.rid ?? ''
    const known = byRule.get(rid)
    if (known) known.count++
    else
      byRule.set(rid, {
        rid,
        label: fields.label ?? '',
        action: fields.action ?? '',
        iface: interfaceName(fields.interface),
        count: 1,
      })
  }
  return [...byRule.values()].sort((a, b) => b.count - a.count)
})

/** Upstream's semantic scheme in the data colours: green passes, red blocks, … */
const actionSlots: Record<string, number> = {
  pass: 6,
  block: 12,
  match: 4,
  rdr: 1,
  nat: 1,
  binat: 1,
}
const OTHER_SLOT = 3

const config = computed(() => {
  const shown = rules.value
  const chart = pie(
    categorySource(
      t('dashboard.firewall.events'),
      shown.map(({ label, iface, count }) => ({
        label: `${label || t('dashboard.firewall.no_label')} (${iface})`,
        value: count,
      })),
      formatNumber
    )
  )
  if (readOption(firewallOptions.colorscheme, props.config.colorscheme) === 'semantic') {
    const [dataset] = chart.data.datasets
    if (dataset) dataset.colorSlots = shown.map(({ action }) => actionSlots[action] ?? OTHER_SLOT)
  }
  return chart
})
</script>

<template>
  <WidgetFrame
    :error="store.error"
    :loaded="store.loaded"
  >
    <p
      v-if="store.entries.length === 0"
      class="mb-0"
    >
      {{ $t('dashboard.firewall.empty') }}
    </p>
    <template v-else-if="wide">
      <h3 class="text-title-small">{{ $t('dashboard.firewall.live_log') }}</h3>
      <v-table
        density="compact"
        class="mb-4"
      >
        <thead>
          <tr>
            <th scope="col">{{ $t('dashboard.firewall.columns.action') }}</th>
            <th scope="col">{{ $t('dashboard.firewall.columns.time') }}</th>
            <th scope="col">{{ $t('dashboard.firewall.columns.interface') }}</th>
            <th scope="col">{{ $t('dashboard.firewall.columns.source') }}</th>
            <th scope="col">{{ $t('dashboard.firewall.columns.destination') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="entry in latest"
            :key="entry.id"
          >
            <td>
              <v-status-chip :color="actionColor(entry.fields.action)">{{
                entry.fields.action
              }}</v-status-chip>
            </td>
            <td>{{ Number.isNaN(entry.time) ? '' : clock.format(entry.time) }}</td>
            <td>{{ interfaceName(entry.fields.interface) }}</td>
            <td>{{ hostPort(entry, 'src') }}</td>
            <td>{{ hostPort(entry, 'dst') }}</td>
          </tr>
        </tbody>
      </v-table>
      <h3 class="text-title-small">{{ $t('dashboard.firewall.events') }}</h3>
      <v-table
        density="compact"
        class="mb-0"
      >
        <thead>
          <tr>
            <th scope="col">{{ $t('dashboard.firewall.columns.rule') }}</th>
            <th
              scope="col"
              class="text-end"
            >
              {{ $t('dashboard.firewall.columns.count') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="rule in rules.slice(0, ROWS)"
            :key="rule.rid"
          >
            <td>
              <v-status-chip :color="actionColor(rule.action)">{{ rule.action }}</v-status-chip>
              {{ rule.label || $t('dashboard.firewall.no_label') }}
            </td>
            <td class="text-end">{{ formatNumber(rule.count) }}</td>
          </tr>
        </tbody>
      </v-table>
    </template>
    <ChartView
      v-else
      :label="$t('dashboard.firewall.events')"
      :config="config"
      height="12rem"
    />
  </WidgetFrame>
</template>
