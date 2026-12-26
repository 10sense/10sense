<script setup lang="ts">
import { ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import RefreshButton from '@/features/app/components/RefreshButton.vue'
import LoadErrorNotice from '../LoadErrorNotice.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import type { DataSlice } from '@/store/slices'
import type { StatisticsNode } from './statisticsTree'

/**
 * A tab of statistics as a tree (`toTree`), searched by name or value, as
 * upstream's treeview pages (e.g. Diagnostics › Statistics, Netstat). The
 * slice loads when its tab is first shown; the top of the tree opens with
 * each load. The tabs of a page share one of these: another slice is another
 * tab, its search new.
 *
 * Closed branches are not rendered (`items-registration="props"`): netstat's
 * sockets alone can be thousands of branches.
 */
const props = defineProps<{
  slice: DataSlice<StatisticsNode[], []>
  /** The tree's name, for assistive technology: the tab's label. */
  label: string
}>()
const { t } = useTranslation()

const search = ref('')
const opened = ref<string[]>([])

watch(
  () => props.slice,
  (slice) => {
    search.value = ''
    opened.value = []
    if (!slice.data) void slice.load()
  },
  { immediate: true }
)
// Each load opens the top again, as upstream's.
watch(
  () => props.slice.data,
  (nodes) => {
    opened.value = (nodes ?? []).filter((node) => node.children).map((node) => node.value)
  },
  { immediate: true }
)
</script>

<template>
  <TabPage>
    <div class="d-flex flex-wrap align-center ga-2 mb-4">
      <SearchField
        v-model="search"
        :label="t('app.statistics_tree.search')"
      />
      <RefreshButton
        :loading="slice.loading"
        @click="slice.load()"
      />
    </div>
    <LoadErrorNotice :error="slice.error">
      <v-skeleton-loader
        v-if="!slice.data && slice.loading"
        type="list-item@8"
      />
      <v-sheet
        v-else-if="slice.data"
        border
        rounded
      >
        <v-treeview
          v-model:opened="opened"
          :items="slice.data"
          :search="search"
          :aria-label="label"
          :no-data-text="t('app.statistics_tree.no_match')"
          density="compact"
          indent-lines
          items-registration="props"
        />
      </v-sheet>
    </LoadErrorNotice>
  </TabPage>
</template>
