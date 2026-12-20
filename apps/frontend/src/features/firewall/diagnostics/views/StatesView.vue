<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { watchDebounced } from '@vueuse/core'
import ActionError from '@/features/app/components/ActionError.vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import ManageBar from '@/features/app/components/ManageBar.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import { selectionSlice } from '@/store/slices'
import DirectionIcon from '../../components/DirectionIcon.vue'
import { ruleEditPath } from '../../paths'
import EndpointText from '../components/EndpointText.vue'
import RuleFilter from '../components/RuleFilter.vue'
import { endpointText } from '../connection'
import { useRuleQuery } from '../ruleQuery'
import { useStatesStore, type PfState } from '../stores/states'

/**
 * Upstream's Diagnostics › States: pf's states, live, paged, sorted and
 * searched by the firewall, and filtered by the rule that made them (in the
 * URL). A state can be dropped, so can the chosen ones, and all that the
 * search and the rule match.
 */
const store = useStatesStore()
const { t } = useTranslation()
const rule = useRuleQuery()

// The table asks for the page it shows (`update:options`): another rule or
// search starts again on the first page.
const page = ref(1)
const restart = () => (page.value === 1 ? void store.states.reload() : (page.value = 1))
watch(
  rule,
  (label, before) => {
    store.rule = label
    if (before !== undefined) restart()
  },
  { immediate: true }
)
watchDebounced(() => store.search, restart, { debounce: 400 })

/** Without a search or a rule, a kill would drop nothing: upstream hides it. */
const filtered = computed(() => store.search.trim() !== '' || rule.value !== '')

/** A search or a rule without matches keeps the table, and its filters. */
const empty = computed(() => {
  const { empty } = store.states
  return filtered.value && empty !== null ? false : empty
})

const columns = computed((): DataColumn<PfState>[] => [
  // The firewall's fields: the keys a sort sends.
  { key: 'interface', title: t('firewall.diagnostics.states.columns.interface') },
  { key: 'direction', title: t('firewall.diagnostics.states.columns.direction') },
  { key: 'proto', title: t('firewall.diagnostics.states.columns.proto') },
  {
    key: 'source',
    title: t('firewall.diagnostics.states.columns.source'),
    rowHeader: true,
    sortable: false,
    cellProps: { class: 'font-weight-regular' },
  },
  {
    key: 'nat',
    title: t('firewall.diagnostics.states.columns.nat'),
    sortable: false,
  },
  {
    key: 'destination',
    title: t('firewall.diagnostics.states.columns.destination'),
    sortable: false,
  },
  { key: 'gateway', title: t('firewall.diagnostics.states.columns.gateway'), sortable: false },
  { key: 'state', title: t('firewall.diagnostics.states.columns.state') },
  {
    key: 'descr',
    title: t('firewall.diagnostics.states.columns.rule'),
    value: (row) => row.rule.descr,
  },
  {
    key: 'actions',
    title: t('firewall.diagnostics.states.columns.actions'),
    value: () => '',
    sortable: false,
  },
])
const table = useColumns(columns)
const endpoints = ['source', 'nat', 'destination'] as const

const selection = selectionSlice(
  () => store.states.rows,
  (row: PfState) => row.id
)
const managing = computed(() => selection.managing)
/** A rule made here opens in Rules; the firewall's own have no page. */
const ruleLink = (row: PfState) => ruleEditPath(row.rule.label)
async function dropSelected() {
  if (await store.removeMany.run(selection.rows.map(({ id }) => id))) selection.stop()
}
</script>

<template>
  <TabPage
    :error="store.states.error"
    :retry="() => store.states.reload()"
  >
    <TableContainer :empty="empty">
      <template #empty>{{ $t('firewall.diagnostics.states.empty') }}</template>
      <template
        v-if="filtered"
        #actions
      >
        <ConfirmingButton
          variant="outline-danger"
          :title="$t('firewall.diagnostics.states.kill.title')"
          :message="$t('firewall.diagnostics.states.kill.message')"
          :confirm-label="$t('firewall.diagnostics.states.kill.label')"
          :loading="store.kill.busy"
          @confirm="store.kill.run()"
        >
          {{ $t('firewall.diagnostics.states.kill.label') }}
        </ConfirmingButton>
      </template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="store.states.loading"
          @refresh="store.states.reload()"
        >
          <SearchField v-model="store.search" />
          <RuleFilter v-model="rule" />
        </TableToolbar>
      </template>
      <ActionError :action="store.kill" />
      <ActionError :action="store.removal" />
      <ActionError :action="store.removeMany" />
      <DataTable
        v-model:page="page"
        v-model:selected="selection.ids"
        :headers="table.headers"
        :items="store.states.rows"
        item-value="id"
        :items-length="store.states.total"
        :caption="$t('firewall.diagnostics.states.caption')"
        :selecting="managing"
        :loading="store.states.loading"
        @update:options="store.states.load"
      >
        <template #item.direction="{ item }">
          <DirectionIcon :dir="item.direction" />
        </template>
        <template
          v-for="key in endpoints"
          :key="key"
          #[`item.${key}`]="{ item }"
        >
          <EndpointText :endpoint="item[key]" />
        </template>
        <template #item.descr="{ item }">
          <RouterLink
            v-if="ruleLink(item)"
            :to="ruleLink(item) ?? ''"
            >{{ item.rule.descr }}</RouterLink
          >
          <template v-else>{{ item.rule.descr }}</template>
        </template>
        <template #item.actions="{ item }">
          <ConfirmingButton
            variant="text"
            size="small"
            class="text-error pa-0"
            :title="$t('firewall.diagnostics.states.drop.title')"
            :message="
              $t('firewall.diagnostics.states.drop.message', { source: endpointText(item.source) })
            "
            :confirm-label="$t('firewall.diagnostics.states.drop.label')"
            :loading="store.removal.running === item.id"
            :disabled="store.removal.busy || managing"
            @confirm="store.removal.run(item)"
          >
            {{ $t('firewall.diagnostics.states.drop.label')
            }}<span class="d-sr-only">
              {{
                $t('firewall.diagnostics.states.drop.suffix', {
                  source: endpointText(item.source),
                  destination: endpointText(item.destination),
                })
              }}</span
            >
          </ConfirmingButton>
        </template>
      </DataTable>
      <ManageBar
        :managing="managing"
        :selected-count="selection.rows.length"
        @manage="selection.start()"
        @done="selection.stop()"
      >
        <template #actions>
          <ConfirmingButton
            variant="text"
            size="small"
            class="pa-0 text-error"
            :title="
              $t('firewall.diagnostics.states.drop.title_selected', {
                count: selection.rows.length,
              })
            "
            :message="
              $t('firewall.diagnostics.states.drop.message_selected', {
                count: selection.rows.length,
              })
            "
            :confirm-label="$t('firewall.diagnostics.states.drop.label')"
            :loading="store.removeMany.busy"
            @confirm="dropSelected"
          >
            {{ $t('firewall.diagnostics.states.drop.label') }}
          </ConfirmingButton>
        </template>
      </ManageBar>
    </TableContainer>
  </TabPage>
</template>
