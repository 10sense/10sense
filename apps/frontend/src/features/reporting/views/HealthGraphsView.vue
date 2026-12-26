<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useTranslation } from 'i18next-vue'
import ChartFrame from '@/features/app/components/charts/ChartFrame.vue'
import { timeChart } from '@/features/app/components/charts/presets/timeChart'
import { isEmptySource } from '@/features/app/components/charts/timeSource'
import { healthChartSource } from '../adapters/healthChart'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import Notice from '@/features/app/components/Notice.vue'
import ChartGrid from '../components/ChartGrid.vue'
import FilterBar from '@/features/app/components/filter/FilterBar.vue'
import FilterField from '@/features/app/components/filter/FilterField.vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useHealthCategory } from '../composables/useHealthCategory'
import { useHealthGraphStore } from '../stores/healthGraph'
import { useHealthReportsStore } from '../stores/healthReports'

const reports = useHealthReportsStore()
const store = useHealthGraphStore()
const { t } = useTranslation()
const categoryName = useHealthCategory()
/** The report shown: the store's, for the Export button. */
const { category, subject, detail } = storeToRefs(store)

const categories = computed(() =>
  store.categories.map((id) => ({ value: id, label: categoryName(id) }))
)
const subjects = computed(() => store.subjects.map(({ id, name }) => ({ value: id, label: name })))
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

/** Of the subject chosen: while another one loads, its graph is not shown under that name. */
const graph = computed(() => {
  const { data } = store.graph
  const isChosen = data?.category === category.value && data.subject === subject.value
  return isChosen ? data : null
})
const subjectName = computed(
  () => subjects.value.find(({ value }) => value === subject.value)?.label ?? ''
)
const charts = computed(() =>
  (graph.value?.charts ?? []).map((chart) => {
    const source = healthChartSource(chart)
    return {
      title: chart.label
        ? t('reporting.health.graphs.chart_title', {
            subject: subjectName.value,
            label: chart.label,
          })
        : subjectName.value,
      option: timeChart(source, { stacked: stacked.value, logarithmic: logarithmic.value }),
      empty: isEmptySource(source),
    }
  })
)
const isEmpty = computed(
  () =>
    (reports.isLoaded && categories.value.length === 0) ||
    (graph.value !== null && charts.value.length === 0)
)
</script>

<template>
  <TabPage>
    <ActionError :action="store.exportCsv" />
    <LoadErrorNotice :error="reports.list.error">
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
        <v-switch
          v-model="stacked"
          :label="$t('reporting.common.stacked')"
        />
        <v-switch
          v-model="logarithmic"
          :label="$t('reporting.common.logarithmic')"
        />
      </FilterBar>
      <Notice
        v-if="isEmpty"
        variant="warning"
        >{{ $t('reporting.health.graphs.empty') }}</Notice
      >
      <ChartGrid>
        <!-- One, where the first chart is. -->
        <v-col v-if="store.graph.error">
          <ChartFrame
            :title="subjectName"
            :error="store.graph.error"
          />
        </v-col>
        <v-col v-else-if="charts.length === 0 && (reports.list.loading || store.graph.loading)">
          <ChartFrame
            title=""
            empty
            loading
          />
        </v-col>
        <template v-else>
          <v-col
            v-for="chart in charts"
            :key="chart.title"
          >
            <ChartFrame
              :title="chart.title"
              :config="chart.option"
              :empty="chart.empty"
              :loading="store.graph.loading"
            />
          </v-col>
        </template>
      </ChartGrid>
    </LoadErrorNotice>
  </TabPage>
</template>
