<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { mdiEye, mdiRefresh } from '@mdi/js'
import ActionError from '@/features/app/components/ActionError.vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import type { Option } from '@shared/zod/common.dto'
import { rulesPath } from '../../paths'
import RuleList from '../../ruleList/RuleList.vue'
import { bucketOf } from '../../ruleList/ruleGroups'
import FilterRuleSummary from '../components/FilterRuleSummary.vue'
import { allRules, useFilterRulesStore, type RuleView } from '../stores/filterRules'

/**
 * The filter rules (filter_rule.volt) as cards: those of the view in the URL
 * (all, the floating ones, an interface's or a group's), and in inspect mode
 * their statistics. Upstream's "Lookup rule reference" (to the
 * legacy page a generated rule comes from), "View log entries", the link to a
 * rule's states and copying a rule are left out: those pages are not here yet.
 */
const store = useFilterRulesStore()
const route = useRoute()
const router = useRouter()

const view = computed(() =>
  typeof route.params.view === 'string' && route.params.view ? route.params.view : allRules
)
// Before the list loads (RuleList, on mount): it lists the view.
store.view = view.value
watch(view, (value) => {
  store.view = value
  void store.list.load()
})
/** What the page shows besides the rules. */
function load() {
  void store.views.load()
  void store.blank.load()
}
onMounted(load)

/** The views to choose from; one the firewall does not list (any more) as its key, of no known kind. */
const viewOptions = computed((): (Option & Partial<RuleView>)[] => {
  const views = store.views.data ?? []
  return views.some(({ value }) => value === view.value)
    ? views
    : [...views, { value: view.value, label: view.value }]
})
const current = computed(() => viewOptions.value.find(({ value }) => value === view.value))
const choose = (value: string) => void router.replace(rulesPath(value))

/**
 * Upstream's warning: an interface or group with no rules of its own blocks
 * what comes in, but for the generated, group and floating rules. Not known
 * while the views did not load.
 */
const unruled = computed(() => {
  if (store.views.error) return false
  const kind = current.value?.kind
  if (kind !== 'interface' && kind !== 'group') return false
  if (store.list.loading || store.list.error || !store.list.rows) return false
  return !store.list.rows.some((rule) => bucketOf(rule.rank) === kind)
})

function toggleInspect() {
  store.inspect = !store.inspect
  void store.list.load()
}
</script>

<template>
  <TabPage>
    <ActionError :action="store.refreshStats" />
    <v-alert
      v-if="unruled"
      color="info"
      role="note"
      class="mb-3"
    >
      {{ $t('firewall.rules.unruled', { name: current?.label ?? view }) }}
    </v-alert>
    <RuleList
      :rules="store"
      :list-path="rulesPath(view)"
      :lookups="['networks', 'ports']"
      :lookup="store.blank"
      name="firewall-rules"
      :caption="$t('firewall.rules.caption')"
      :empty="$t('firewall.rules.empty')"
      :add="$t('firewall.rules.add')"
      @refresh="load"
    >
      <template #filters>
        <LoadErrorNotice :error="store.views.error">
          <label
            for="firewall-rules-view"
            class="d-sr-only"
            >{{ $t('firewall.rules.view') }}</label
          >
          <OptionSelect
            id="firewall-rules-view"
            :model-value="view"
            :options="viewOptions"
            small
            @update:model-value="choose"
          />
        </LoadErrorNotice>
      </template>
      <template #toggles>
        <v-btn
          :prepend-icon="mdiEye"
          :active="store.inspect"
          :aria-pressed="store.inspect ? 'true' : 'false'"
          variant="text"
          @click="toggleInspect"
        >
          {{ $t('firewall.rules.inspect') }}
        </v-btn>
        <v-btn
          v-if="store.inspect"
          :prepend-icon="mdiRefresh"
          :loading="store.refreshStats.busy"
          variant="text"
          @click="store.refreshStats.run()"
        >
          {{ $t('firewall.rules.refresh_stats') }}
        </v-btn>
      </template>
      <template #card="{ rule }">
        <FilterRuleSummary :rule="rule" />
      </template>
    </RuleList>
  </TabPage>
</template>
