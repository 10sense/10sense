<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import RefreshButton from '@/features/app/components/RefreshButton.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import type { StatisticsSection } from '../statistics'
import { useStatisticsStore } from '../stores/statistics'

/**
 * Upstream's Diagnostics › Statistics: one section of pf's statistics a tab,
 * as a tree, searched by name or value. A section loads when its tab is
 * first shown; the top of the tree opens with it.
 */
const props = defineProps<{ section: StatisticsSection }>()
const store = useStatisticsStore()
const { t } = useTranslation()

const slice = computed(() => store.sections[props.section])
const search = ref('')
const opened = ref<string[]>([])

// The tabs share this view: another tab is another section, its search new.
watch(
  () => props.section,
  (section) => {
    search.value = ''
    opened.value = []
    if (!store.sections[section].data) void store.sections[section].load()
  },
  { immediate: true }
)
// Each load opens the top again, as upstream's.
watch(
  () => slice.value.data,
  (nodes) => {
    opened.value = (nodes ?? []).filter((node) => node.children).map((node) => node.value)
  },
  { immediate: true }
)
</script>

<template>
  <TabPage
    :error="slice.error"
    :retry="() => slice.load()"
  >
    <div class="d-flex flex-wrap align-center ga-2 mb-4">
      <SearchField
        v-model="search"
        :label="t('firewall.diagnostics.statistics.search')"
      />
      <RefreshButton
        :loading="slice.loading"
        @click="slice.load()"
      />
    </div>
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
        :aria-label="t(`firewall.diagnostics.statistics.tabs.${section}`)"
        :no-data-text="t('firewall.diagnostics.statistics.no_match')"
        density="compact"
        indent-lines
      />
    </v-sheet>
  </TabPage>
</template>
