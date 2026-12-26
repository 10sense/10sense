<script setup lang="ts">
import { computed, onMounted, ref, useSlots } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import { useLocalStorage } from '@vueuse/core'
import { mdiBell, mdiBellOutline, mdiCircle, mdiDragVertical } from '@mdi/js'
import ActionError from '@/features/app/components/ActionError.vue'
import { leaveUnasked } from '@/features/app/leaveGuard'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import ManageBar from '@/features/app/components/ManageBar.vue'
import OptionsSelect from '@/features/app/components/form/OptionsSelect.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import ImportExport from '@/features/app/components/table/ImportExport.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import { selectionSlice } from '@/store/slices'
import { createPath, editPath } from '../paths'
import { groupRules, type RuleBucket } from './ruleGroups'
import { movesBefore, ruleName, type Rule, type RuleListSlices } from './ruleListSlices'
import { useRuleDrag } from './useRuleDrag'

/**
 * A page's rules, in the order the firewall evaluates them (nat_rule.volt):
 * grouped by bucket and, optionally, by runs of rules with the same
 * categories; searched and filtered by category. A rule is moved by dragging
 * its handle onto the rule it goes before, or, in manage mode, with "Move
 * here" on that rule, which moves the chosen rules in the order they were
 * chosen. Manage mode also turns rules or their logging on and off, and
 * removes them. Generated rules are read only, and their groups start closed,
 * as do the defunct rules', as upstream's.
 *
 * Slots: `filters`, before the search (the filter rules' view); `toggles`,
 * after the grouping switch (inspect mode); `item.<key>`, the cells of the
 * page's own columns with markup.
 */
const props = defineProps<{
  /** The page's state (`ruleListSlices`). */
  rules: RuleListSlices
  /** The page's own columns, between the switch and the description. */
  columns: DataColumn<Rule>[]
  /** Where the list is: its drawers are under it. */
  listPath: string
  /** Names the table, and the ids of its controls and what it stores. */
  name: string
  caption: string
  empty: string
  add: string
  /** Only the firewall's own rules can be listed (Source NAT's automatic mode): nothing to add or manage. */
  readonly?: boolean
  /** As `TableContainer`'s: the firewall refused the rules, on a page with more to load. */
  denied?: boolean
}>()

const { t } = useTranslation()
/** The page's cell slots, passed on to the table. */
const cellSlots = Object.keys(useSlots()).filter((name) => name.startsWith('item.'))
const route = useRoute()
const router = useRouter()
const { list, categories, toggle, toggleLog, move, removeMany } = props.rules
onMounted(() => {
  void list.load()
  void categories.load()
})

const search = ref('')
const picked = ref<string[]>([])
const byCategory = useLocalStorage(`10sense.firewall.${props.name}.group-by-category`, false)

const categoryOptions = computed(() =>
  (categories.data ?? []).map(({ id, name }) => ({ value: id, label: name }))
)
const needle = computed(() => search.value.trim().toLowerCase())
const filtered = computed(() =>
  list.rows.filter(
    (rule) =>
      (picked.value.length === 0 || rule.categories.some(({ id }) => picked.value.includes(id))) &&
      (needle.value === '' ||
        Object.values(rule.fields).some((value) => value.toLowerCase().includes(needle.value)))
  )
)

/**
 * The rules as rows of their groups (`groupRules`), grouped as the whole list
 * is: a search or a filter leaves each group its key, and so open or closed.
 */
type Row = Rule & { group: string }
const grouping = computed(() => groupRules(list.rows, byCategory.value))
const rows = computed<Row[]>(() =>
  filtered.value.map((rule) => ({ ...rule, group: grouping.value.keyOf.get(rule)! }))
)
const groupValues = computed(() => [...grouping.value.groups.keys()])
const groupOf = (key: unknown) => grouping.value.groups.get(String(key))
const closedBuckets: readonly RuleBucket[] = ['automatic', 'defunct']
const groupClosed = (key: unknown) => {
  const group = groupOf(key)
  return group !== undefined && closedBuckets.includes(group.bucket)
}
const groupTitle = (key: unknown) => {
  const group = groupOf(key)
  if (!group) return String(key)
  const bucket = t(`firewall.rule_list.buckets.${group.bucket}`)
  return group.categories.length === 0
    ? bucket
    : `${bucket}: ${group.categories.map(({ name }) => name).join(', ')}`
}

// The order is the rules' own: no column sorts.
const columns = computed((): DataColumn<Row>[] =>
  [
    { key: 'move', title: t('firewall.rule_list.columns.move'), value: () => '' },
    { key: 'enabled', title: t('firewall.rule_list.columns.enabled') },
    { key: 'log', title: t('firewall.rule_list.columns.log') },
    ...(props.columns as DataColumn<Row>[]),
    {
      key: 'description',
      title: t('firewall.rule_list.columns.description'),
      value: (rule: Row) => ruleName(rule),
      rowHeader: true,
    },
  ].map((column) => ({ ...column, sortable: false }))
)
const table = useColumns(columns)

const movable = (rule: Rule) => !rule.automatic
const detailPath = (rule: Rule) => (rule.automatic ? undefined : editPath(props.listPath, rule.id))

const selection = selectionSlice(
  () => filtered.value.filter(movable),
  (rule: Rule) => rule.id
)
const managing = computed(() => selection.managing)
/** The chosen rules' ids, in the order they were chosen. */
const chosen = computed(() => selection.ids)
const chosenParams = computed(() => ({
  count: selection.rows.length,
  name: selection.rows[0] ? ruleName(selection.rows[0]) : '',
}))

/** The rules by id, for what can move where. */
const byId = computed(() => new Map(list.rows.map((rule) => [rule.id, rule])))
const accepts = (ids: readonly string[], target: Rule) =>
  movesBefore(
    ids.flatMap((id) => byId.value.get(id) ?? []),
    target
  )

const drag = useRuleDrag<Rule>({
  accepts,
  dragged: (rule) => (chosen.value.includes(rule.id) ? chosen.value : [rule.id]),
  drop: (ids, target) => void move.run(ids, target),
})

async function removeChosen() {
  if (!(await removeMany.run(chosen.value))) return
  selection.stop()
  // The drawer can't stay open on a rule that no longer exists.
  const open = route.params.id
  if (typeof open === 'string' && !list.rows.some((rule) => rule.id === open)) {
    await leaveUnasked(router, props.listPath)
  }
}

function reload() {
  void list.load()
  void categories.load()
}
</script>

<template>
  <TableContainer
    :empty="list.empty"
    :denied="denied"
  >
    <template #empty>{{ empty }}</template>
    <template #toolbar>
      <TableToolbar
        :table="table"
        refreshable
        :loading="list.loading"
        @refresh="reload"
      >
        <slot name="filters" />
        <SearchField v-model="search" />
        <template v-if="categoryOptions.length > 0">
          <label
            :for="`${name}-categories`"
            class="d-sr-only"
            >{{ $t('firewall.rule_list.filter.category') }}</label
          >
          <OptionsSelect
            :id="`${name}-categories`"
            v-model="picked"
            :options="categoryOptions"
            :placeholder="$t('firewall.rule_list.filter.all_categories')"
          />
        </template>
        <v-switch
          :id="`${name}-group-by-category`"
          v-model="byCategory"
          hide-details
          :label="$t('firewall.rule_list.group_by_category')"
        />
        <slot name="toggles" />
        <!-- Upstream's CSV is the configured rules: none to add or show when readonly. -->
        <template
          v-if="!readonly"
          #tools
        >
          <ImportExport
            :importer="rules.importCsv"
            :exporter="rules.exportCsv"
          />
        </template>
      </TableToolbar>
    </template>
    <ActionError :action="toggle" />
    <ActionError :action="toggleLog" />
    <ActionError :action="move" />
    <ActionError :action="removeMany" />
    <DataTable
      v-model:selected="selection.ids"
      :headers="table.headers"
      :items="rows"
      item-value="id"
      :caption="caption"
      :to="managing ? undefined : detailPath"
      :selecting="managing"
      :item-selectable="movable"
      :row-enabled="(rule) => rule.enabled"
      :row-class="(rule) => (drag.isTarget(rule) ? 'row-info' : '')"
      :row-attrs="drag.rowAttrs"
      :loading="list.loading"
      group-by="group"
      :group-label="(_, key) => groupTitle(key)"
      :group-closed="groupClosed"
      :group-values="groupValues"
      virtual
    >
      <template
        v-for="slot in cellSlots"
        #[slot]="scope"
        :key="slot"
      >
        <slot
          :name="slot"
          v-bind="scope"
        />
      </template>
      <template #group-title="{ value }">
        {{ groupTitle(value) }}
        <v-icon
          v-for="category in groupOf(value)?.categories.filter((c) => c.color) ?? []"
          :key="category.id"
          :icon="mdiCircle"
          :color="`#${category.color}`"
          size="x-small"
          class="ms-1"
          aria-hidden="true"
        />
      </template>
      <template #item.move="{ item }">
        <v-btn
          v-if="managing && chosen.length > 0 && accepts(chosen, item)"
          variant="text"
          size="small"
          class="pa-0"
          :disabled="move.busy"
          @click="move.run(chosen, item)"
        >
          {{ $t('firewall.rule_list.move_here')
          }}<span class="d-sr-only">
            {{
              $t('firewall.rule_list.move_here_suffix', { ...chosenParams, before: ruleName(item) })
            }}</span
          >
        </v-btn>
        <v-icon
          v-else-if="movable(item)"
          v-bind="drag.handleAttrs(item)"
          :icon="mdiDragVertical"
          :title="$t('firewall.rule_list.drag')"
          class="cursor-grab"
          aria-hidden="true"
        />
      </template>
      <template #item.enabled="{ item }">
        <v-switch
          :model-value="item.enabled"
          :disabled="item.automatic || toggle.busy"
          :aria-label="$t('firewall.rule_list.toggle', { name: ruleName(item) })"
          @update:model-value="toggle.run([item.id], $event === true)"
        />
      </template>
      <template #item.log="{ item }">
        <v-btn
          :icon="item.log ? mdiBell : mdiBellOutline"
          :color="item.log ? 'primary' : undefined"
          variant="text"
          size="small"
          :disabled="item.automatic || toggleLog.busy"
          :aria-pressed="item.log ? 'true' : 'false'"
          :aria-label="$t('firewall.rule_list.log', { name: ruleName(item) })"
          @click="toggleLog.run([item.id], !item.log)"
        />
      </template>
      <template #item.description="{ item, to }">
        <RowLink
          :to="managing ? undefined : to"
          :enabled="item.enabled"
          >{{ ruleName(item) }}</RowLink
        >
        <v-icon
          v-for="category in item.categories.filter((c) => c.color)"
          :key="category.id"
          :icon="mdiCircle"
          :color="`#${category.color}`"
          size="x-small"
          class="ms-1"
          :aria-label="category.name"
          role="img"
          aria-hidden="false"
        />
      </template>
    </DataTable>
    <ManageBar
      v-if="!readonly"
      :managing="managing"
      :selected-count="selection.rows.length"
      @manage="selection.start()"
      @done="selection.stop()"
    >
      <template #actions>
        <v-btn
          variant="text"
          size="small"
          class="pa-0"
          :disabled="toggle.busy"
          @click="toggle.run(chosen, true)"
        >
          {{ $t('common.enable') }}
        </v-btn>
        <v-btn
          variant="text"
          size="small"
          class="pa-0"
          :disabled="toggle.busy"
          @click="toggle.run(chosen, false)"
        >
          {{ $t('common.disable') }}
        </v-btn>
        <v-btn
          variant="text"
          size="small"
          class="pa-0"
          :disabled="toggleLog.busy"
          @click="toggleLog.run(chosen, true)"
        >
          {{ $t('firewall.rule_list.log_on') }}
        </v-btn>
        <v-btn
          variant="text"
          size="small"
          class="pa-0"
          :disabled="toggleLog.busy"
          @click="toggleLog.run(chosen, false)"
        >
          {{ $t('firewall.rule_list.log_off') }}
        </v-btn>
        <ConfirmingButton
          variant="text"
          size="small"
          class="pa-0 text-error"
          :title="$t('firewall.rule_list.remove.title_selected', chosenParams)"
          :message="$t('firewall.rule_list.remove.message_selected', chosenParams)"
          :confirm-label="$t('common.remove')"
          :loading="removeMany.busy"
          @confirm="removeChosen"
        >
          {{ $t('common.remove') }}
        </ConfirmingButton>
      </template>
    </ManageBar>
    <template
      v-if="!readonly"
      #add
    >
      <AddButton :to="createPath(listPath)">{{ add }}</AddButton>
    </template>
  </TableContainer>
</template>
