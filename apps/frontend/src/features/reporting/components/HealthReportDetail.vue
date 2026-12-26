<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import RecordDrawer from '@/features/app/components/record/RecordDrawer.vue'
import { useHealthCategory } from '../composables/useHealthCategory'
import { reportingPaths } from '../paths'
import { useHealthGraphStore } from '../stores/healthGraph'
import { useHealthReportsStore } from '../stores/healthReports'
import ResetSection from './ResetSection.vue'
import FactItem from '@/features/app/components/facts/FactItem.vue'
import FactList from '@/features/app/components/facts/FactList.vue'

const props = defineProps<{ id: string }>()
const reports = useHealthReportsStore()
const graphs = useHealthGraphStore()
const categoryName = useHealthCategory()

const report = computed(() => reports.list.rows.find(({ id }) => id === props.id))
watch(
  () => report.value?.id,
  () => {
    if (report.value) void graphs.updated.load(report.value.id, report.value.category)
  },
  { immediate: true }
)

const updated = computed(() => {
  const last = graphs.updated.data
  return last?.reportId === props.id ? last.time : null
})

const drawer = useTemplateRef<{ close: () => Promise<void> }>('drawer')
async function remove() {
  const { id } = props
  if (!report.value) return
  if ((await reports.removal.run(report.value)) && props.id === id) await drawer.value?.close()
}
</script>

<template>
  <!-- No title: the card in it begins with the report's name. -->
  <RecordDrawer
    ref="drawer"
    title=""
    :close-to="reportingPaths.healthReports"
    :record="report"
    :loaded="reports.isLoaded"
    :failed="!!reports.list.error"
    :denied="reports.list.denied"
    :gone-text="$t('reporting.health.reports.gone')"
  >
    <template #default="{ record: report }">
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">{{ report.id }}</h2>
        <FactList>
          <FactItem :label="$t('reporting.health.reports.columns.category')">{{
            categoryName(report.category)
          }}</FactItem>
          <FactItem :label="$t('reporting.health.reports.report.last_updated')">
            <RelativeTime
              v-if="updated"
              :time="updated"
            />
            <span
              v-else
              class="text-disabled"
              >{{ $t('reporting.health.reports.report.never') }}</span
            >
          </FactItem>
        </FactList>
      </section>
      <ResetSection
        :action="reports.removal"
        :title="$t('reporting.health.reports.remove.title')"
        :message="$t('reporting.health.reports.remove.message')"
        :confirm-label="$t('reporting.health.reports.remove.confirm')"
        @confirm="remove"
      >
        {{ $t('reporting.health.reports.remove.label') }}
      </ResetSection>
    </template>
  </RecordDrawer>
</template>
