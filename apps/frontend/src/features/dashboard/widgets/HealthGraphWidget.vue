<script setup lang="ts">
import { computed, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { getJson } from '@/lib/api'
import ChartView from '@/features/app/components/charts/ChartView.vue'
import { timeChart } from '@/features/app/components/charts/presets/timeChart'
import { healthChartSource } from '@/features/reporting/adapters/healthChart'
import { useHealthCategory } from '@/features/reporting/composables/useHealthCategory'
import { healthCharts } from '@/features/reporting/stores/healthGraph'
import WidgetFrame from '../components/WidgetFrame.vue'
import { useWidgetPoll } from '../composables/useWidgetPoll'
import type { WidgetProps } from './tile'
import { readOption } from './options'
import { healthGraphOptions, healthSubjects } from './schemas'

/**
 * HealthGraph.js: one health report, as the Health page draws it (a chart per
 * scale), under a title that names it. Each instance shows its own.
 */
const props = defineProps<WidgetProps>()

const { t } = useTranslation()
const categoryName = useHealthCategory()

/** As upstream's `_normalizeConfig`: a report that is gone is the first one there is. */
async function load() {
  const subjects = await healthSubjects()
  const categoryChoices = Object.keys(subjects).map((value) => ({ value, label: value }))
  const stored = props.config.category
  const category = categoryChoices.some(({ value }) => value === stored)
    ? String(stored)
    : (categoryChoices[0]?.value ?? '')
  const subjectChoices = (subjects[category] ?? []).map(({ id, name }) => ({
    value: id,
    label: name,
  }))
  const subject = readOption(healthGraphOptions.subject, props.config.subject, subjectChoices)
  const detail = String(readOption(healthGraphOptions.granularity, props.config.granularity))
  if (!subject) return { category, name: '', charts: [] }
  const response = await getJson('/diagnostics/systemhealth/get_system_health/{rrd}/{detail}', {
    rrd: `${subject}-${category}`,
    detail: ['0', '1', '2', '3'].includes(detail) ? detail : '0',
  })
  const name = subjectChoices.find(({ value }) => value === subject)?.label ?? subject
  return { category, name, charts: healthCharts(response) }
}

const { data, error, refresh } = useWidgetPoll(load, 60)
watch(() => props.config, refresh, { deep: true })

/** Upstream keeps "true" and "1" from older settings. */
const yes = (value: unknown) => value === true || value === 'true' || value === '1'

const title = computed(() =>
  data.value?.name
    ? t('dashboard.health_graph.title_of', {
        category: categoryName(data.value.category),
        subject: data.value.name,
      })
    : undefined
)
const charts = computed(() =>
  (data.value?.charts ?? []).map((chart, i) => ({
    key: `${i}:${chart.label}`,
    label: chart.label,
    config: timeChart(healthChartSource(chart), {
      stacked: yes(props.config.stacked),
      logarithmic: yes(props.config.logarithmic),
    }),
  }))
)
</script>

<template>
  <WidgetFrame
    :error="error"
    :loaded="data !== null"
    :title="title"
  >
    <p
      v-if="charts.length === 0"
      class="mb-0"
    >
      {{ $t('dashboard.health_graph.empty') }}
    </p>
    <div
      v-for="chart in charts"
      :key="chart.key"
      class="mb-2"
    >
      <h3
        v-if="chart.label"
        class="text-title-small"
      >
        {{ chart.label }}
      </h3>
      <ChartView
        :label="chart.label || (title ?? '')"
        :config="chart.config"
        height="16rem"
      />
    </div>
  </WidgetFrame>
</template>
