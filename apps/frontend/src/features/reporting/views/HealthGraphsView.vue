<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BButton, BFormCheckbox } from 'bootstrap-vue-next'
import TimeChart from '@/features/app/components/charts/TimeChart.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import ActionError from '@/features/settings/components/common/ActionError.vue'
import Notice from '@/features/settings/components/common/Notice.vue'
import { formatMeasure } from '@/lib/format'
import ChartGrid from '../components/ChartGrid.vue'
import FilterBar from '@/features/app/components/filter/FilterBar.vue'
import FilterField from '@/features/app/components/filter/FilterField.vue'
import ReportingPage from '../components/ReportingPage.vue'
import { useHealthCategory } from '../composables/useHealthCategory'
import { useHealthGraphStore } from '../stores/healthGraph'
import { useHealthReportsStore } from '../stores/healthReports'

const reports = useHealthReportsStore()
const store = useHealthGraphStore()
const { t } = useTranslation()
const categoryName = useHealthCategory()

/** The most asked for first; the others follow. */
const order = ['system', 'traffic', 'packets', 'quality']
const rank = (category: string) => (order.includes(category) ? order.indexOf(category) : 99)
const categories = computed(() =>
  reports.categories
    .filter((id) => reports.subjects[id]?.length)
    .sort((a, b) => rank(a) - rank(b))
    .map((id) => ({ value: id, label: categoryName(id) }))
)
const pickedCategory = ref('')
const category = computed({
  get: () =>
    (categories.value.find(({ value }) => value === pickedCategory.value) ?? categories.value[0])
      ?.value ?? '',
  set: (value) => (pickedCategory.value = value),
})

const subjects = computed(() =>
  (reports.subjects[category.value] ?? []).map(({ id, name }) => ({ value: id, label: name }))
)
const pickedSubject = ref('')
const subject = computed({
  get: () =>
    (subjects.value.find(({ value }) => value === pickedSubject.value) ?? subjects.value[0])
      ?.value ?? '',
  set: (value) => (pickedSubject.value = value),
})

const detail = ref('0')
const details = computed(() => [
  { value: '0', label: t('reporting.health.graphs.granularity.minute') },
  { value: '1', label: t('reporting.health.graphs.granularity.five_minutes') },
  { value: '2', label: t('reporting.health.graphs.granularity.hour') },
  { value: '3', label: t('reporting.health.graphs.granularity.day') },
])
const stacked = ref(false)
const logarithmic = ref(false)

const loadGraph = async () => {
  if (subject.value) await store.graph.load(category.value, subject.value, detail.value)
}
onMounted(() => void reports.list.load())
watch([category, subject, detail], loadGraph, { immediate: true })
const retry = () => Promise.all([reports.list.load(), loadGraph()])

/** Of the subject chosen: while another one loads, its graph is not shown under that name. */
const graph = computed(() => {
  const { data } = store.graph
  const isChosen = data?.category === category.value && data.subject === subject.value
  return isChosen ? data : null
})
const subjectName = computed(
  () => subjects.value.find(({ value }) => value === subject.value)?.label ?? ''
)
const format = (unit: string) => (value: number) =>
  unit === '%' ? `${formatMeasure(value)}%` : `${formatMeasure(value)} ${unit}`.trim()

const charts = computed(() =>
  (graph.value?.charts ?? []).map(({ label, times, series }) => ({
    title: label
      ? t('reporting.health.graphs.chart_title', { subject: subjectName.value, label })
      : subjectName.value,
    times,
    series: series.map(({ name, unit, values }, i) => ({
      name,
      slot: i + 1,
      values,
      format: format(unit),
    })),
  }))
)
const isEmpty = computed(
  () =>
    (reports.isLoaded && categories.value.length === 0) ||
    (graph.value !== null && charts.value.length === 0)
)
</script>

<template>
  <ReportingPage
    page="health"
    :error="reports.list.error ?? store.graph.error"
    :retry="retry"
  >
    <template #actions>
      <BButton
        variant="outline-primary"
        size="sm"
        :disabled="!subject || store.exportCsv.busy"
        :loading="store.exportCsv.busy"
        :loading-text="$t('common.loading')"
        @click="store.exportCsv.run(category, subject, detail)"
      >
        {{ $t('reporting.health.export.label') }}
      </BButton>
    </template>
    <ActionError :action="store.exportCsv" />
    <FilterBar v-if="categories.length || !reports.isLoaded">
      <FilterField
        id="health-category"
        :label="$t('reporting.health.graphs.filters.category')"
      >
        <OptionSelect
          id="health-category"
          v-model="category"
          :options="categories"
          small
        />
      </FilterField>
      <FilterField
        id="health-subject"
        :label="$t('reporting.health.graphs.filters.subject')"
      >
        <OptionSelect
          id="health-subject"
          v-model="subject"
          :options="subjects"
          small
        />
      </FilterField>
      <FilterField
        id="health-granularity"
        :label="$t('reporting.health.graphs.filters.granularity')"
      >
        <OptionSelect
          id="health-granularity"
          v-model="detail"
          :options="details"
          small
        />
      </FilterField>
      <BFormCheckbox
        v-model="stacked"
        :unchecked-value="false"
        switch
        >{{ $t('reporting.common.stacked') }}</BFormCheckbox
      >
      <BFormCheckbox
        v-model="logarithmic"
        :unchecked-value="false"
        switch
        >{{ $t('reporting.common.logarithmic') }}</BFormCheckbox
      >
    </FilterBar>
    <Notice
      v-if="isEmpty"
      variant="warning"
      >{{ $t('reporting.health.graphs.empty') }}</Notice
    >
    <ChartGrid>
      <!-- Where the first chart will be; its title is not known yet either. -->
      <TimeChart
        v-if="charts.length === 0 && (reports.list.loading || store.graph.loading)"
        title=""
        :times="[]"
        :series="[]"
        loading
      />
      <TimeChart
        v-for="chart in charts"
        :key="chart.title"
        :title="chart.title"
        :times="chart.times"
        :series="chart.series"
        :stacked="stacked && !logarithmic"
        :logarithmic="logarithmic"
        :loading="store.graph.loading"
      />
    </ChartGrid>
  </ReportingPage>
</template>
