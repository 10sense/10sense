<script setup lang="ts">
import { computed, ref } from 'vue'
import { BButton } from 'bootstrap-vue-next'
import DateField from '@/features/app/components/form/DateField.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import ActionError from '@/features/settings/components/common/ActionError.vue'
import FilterBar from '@/features/app/components/filter/FilterBar.vue'
import FilterField from '@/features/app/components/filter/FilterField.vue'
import InsightGate from '../components/InsightGate.vue'
import ReportingPage from '../components/ReportingPage.vue'
import { useInsightStore } from '../stores/insight'
import { daysAgo } from '../stores/insightDetails'
import { useInsightExportStore } from '../stores/insightExport'

const insight = useInsightStore()
const store = useInsightExportStore()

const collections = computed(() => insight.source.data?.collections ?? [])
const pickedCollection = ref('')
const collection = computed(
  () =>
    collections.value.find(({ name }) => name === pickedCollection.value) ?? collections.value[0]
)
const resolutions = computed(() => (collection.value?.resolutions ?? []).map(String))
const pickedResolution = ref('')
const resolution = computed(() =>
  resolutions.value.includes(pickedResolution.value)
    ? pickedResolution.value
    : (resolutions.value[0] ?? '')
)
const asOptions = (values: string[]) => values.map((value) => ({ value, label: value }))

const from = ref(daysAgo(1))
const to = ref(daysAgo(0))

function download() {
  if (!collection.value) return
  void store.download.run({
    collection: collection.value.name,
    resolution: resolution.value,
    from: from.value,
    to: to.value,
  })
}
</script>

<template>
  <ReportingPage
    page="insight"
    :error="insight.source.error"
    :retry="insight.source.load"
  >
    <InsightGate>
      <ActionError :action="store.download" />
      <FilterBar>
        <FilterField
          id="export-collection"
          :label="$t('reporting.insight.export.collection')"
        >
          <OptionSelect
            id="export-collection"
            :model-value="collection?.name ?? ''"
            :options="asOptions(collections.map(({ name }) => name))"
            small
            @update:model-value="pickedCollection = $event"
          />
        </FilterField>
        <FilterField
          id="export-resolution"
          :label="$t('reporting.insight.export.resolution')"
        >
          <OptionSelect
            id="export-resolution"
            :model-value="resolution"
            :options="asOptions(resolutions)"
            small
            @update:model-value="pickedResolution = $event"
          />
        </FilterField>
      </FilterBar>
      <FilterBar>
        <FilterField
          id="export-from"
          :label="$t('reporting.common.date_from')"
        >
          <DateField
            id="export-from"
            v-model="from"
            :max="to"
          />
        </FilterField>
        <FilterField
          id="export-to"
          :label="$t('reporting.common.date_to')"
        >
          <DateField
            id="export-to"
            v-model="to"
            :min="from"
          />
        </FilterField>
      </FilterBar>
      <BButton
        variant="primary"
        size="sm"
        :disabled="!collection || store.download.busy"
        :loading="store.download.busy"
        :loading-text="$t('common.loading')"
        @click="download"
      >
        {{ $t('reporting.insight.export.submit') }}
      </BButton>
    </InsightGate>
  </ReportingPage>
</template>
