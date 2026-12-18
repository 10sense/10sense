<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'
import RelativeTime from '@/features/app/components/RelativeTime.vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import { useHealthCategory } from '../composables/useHealthCategory'
import { reportingPaths } from '../paths'
import { useHealthGraphStore } from '../stores/healthGraph'
import { useHealthReportsStore } from '../stores/healthReports'
import ResetSection from './ResetSection.vue'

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
  <DetailDrawer
    :loading="!report && !reports.isLoaded && !reports.list.error"
    ref="drawer"
    title=""
    :close-to="reportingPaths.healthReports"
  >
    <template v-if="report">
      <section class="border rounded pa-4 mb-3">
        <h2 class="text-title-large font-weight-semibold text-break mb-3">{{ report.id }}</h2>
        <v-row
          tag="dl"
          dense
          class="mb-0"
        >
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('reporting.health.reports.columns.category') }}
            </dt>
            <dd class="mb-0">{{ categoryName(report.category) }}</dd>
          </v-col>
          <v-col
            tag="div"
            cols="6"
          >
            <dt class="text-body-small font-weight-regular text-medium-emphasis">
              {{ $t('reporting.health.reports.report.last_updated') }}
            </dt>
            <dd class="mb-0">
              <RelativeTime
                v-if="updated"
                :time="updated"
              />
              <span
                v-else
                class="text-disabled"
                >{{ $t('reporting.health.reports.report.never') }}</span
              >
            </dd>
          </v-col>
        </v-row>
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
    <StateNotice
      v-else-if="reports.isLoaded"
      state="empty"
      :message="$t('reporting.health.reports.gone')"
    />
    <template #footer="{ close }"><DrawerFooter @close="close" /></template>
  </DetailDrawer>
</template>
