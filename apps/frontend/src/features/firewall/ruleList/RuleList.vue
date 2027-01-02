<script setup lang="ts">
import { computed, onMounted, ref, useSlots } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import { useLocalStorage } from '@vueuse/core'
import {
  mdiBellOffOutline,
  mdiBellOutline,
  mdiCancel,
  mdiCheckCircleOutline,
  mdiCircle,
  mdiDeleteOutline,
  mdiDragVertical,
} from '@mdi/js'
import ActionError from '@/features/app/components/ActionError.vue'
import { leaveUnasked } from '@/features/app/leaveGuard'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import BulkSelectionActions from '@/features/app/components/BulkSelectionActions.vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import OptionsSelect from '@/features/app/components/form/OptionsSelect.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import ImportExport from '@/features/app/components/table/ImportExport.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import { bulkSelectionSlice } from '@/store/slices'
import { useCurrentId } from '@/features/app/composables/useCurrentId'
import type { Message } from '@shared/i18n/message'
import { createPath, editPath } from '../paths'
import { groupRules, type RuleBucket } from './ruleGroups'
import RuleCard from './RuleCard.vue'
import RuleCardGroups, { type RuleCardGroup } from './RuleCardGroups.vue'
import RuleLogButton from './RuleLogButton.vue'
import RuleMoveHere from './RuleMoveHere.vue'
import RuleSwitch from './RuleSwitch.vue'
import { movesBefore, ruleName, type Rule, type RuleListSlices } from './ruleListSlices'
import { useRuleDrag } from './useRuleDrag'

/**
 * A page's rules, in the order the firewall evaluates them (nat_rule.volt):
 * grouped by bucket and, optionally, by runs of rules with the same
 * categories; searched and filtered by category. A rule is moved by dragging
 * its handle onto the rule it goes before, or with "Move
 * here" on that rule, which moves the chosen rules in the order they were
 * chosen. The chosen rules can also be removed, or they or their
 * logging turned on and off. Generated rules are read only, and their groups start closed,
 * as do the defunct rules', as upstream's.
 *
 * The rules are the rows of a table with the page's `columns`, or, with a
 * `card` slot, cards: the slot says what the rule does, under its name.
 *
 * Slots: `filters`, before the search (the filter rules' view); `toggles`,
 * after the grouping switch (inspect mode); `card`; `item.<key>`, the cells of
 * the page's own columns with markup.
 */
const props = defineProps<{
  /** The page's state (`ruleListSlices`). */
  rules: RuleListSlices
  /** The page's own columns, between the switch and the description: for a table. */
  columns?: DataColumn<Rule>[]
  /** Where the list is: its drawers are under it. */
  listPath: string
  /** Names the table, and the ids of its controls and what it stores. */
  name: string
  caption: string
  empty: string
  add: string
  /**
   * What the page's columns and drawer name networks and ports by: loaded with
   * the rules, and as needed as they are.
   */
  lookups?: readonly ('networks' | 'ports')[]
  /**
   * What else the page's cards need to say what a rule does: the rules show once
   * it is there, and its error in their place.
   */
  lookup?: { data: unknown; error: Message[] | null }
  /** Only the firewall's own rules can be listed (Source NAT's automatic mode): nothing to add or choose. */
  readonly?: boolean
}>()
/** The toolbar's Refresh, which loads the rules: for what else the page shows. */
const emit = defineEmits<{ refresh: [] }>()

const { t } = useTranslation()
/** The page's cell slots, passed on to the table. */
const cellSlots = Object.keys(useSlots()).filter((name) => name.startsWith('item.'))
const route = useRoute()
const router = useRouter()
const { list, categories, toggle, toggleLog, move, removeMany } = props.rules
function reload() {
  void list.load()
  void categories.load()
  for (const lookup of props.lookups ?? []) void props.rules[lookup].load()
}
onMounted(reload)
function refresh() {
  reload()
  emit('refresh')
}
/** Without the names of networks and ports, the rules would show wrong ones. */
const error = computed(
  () => list.error ?? props.rules.networks.error ?? props.rules.ports.error ?? props.lookup?.error
)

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

/** The same groups for cards: those with rules to show. */
const cardGroups = computed<RuleCardGroup[]>(() =>
  groupValues.value
    .map((key) => ({
      key,
      title: groupTitle(key),
      categories: groupOf(key)?.categories ?? [],
      closed: groupClosed(key),
      rules: rows.value.filter((rule) => rule.group === key),
    }))
    .filter(({ rules }) => rules.length > 0)
)
const lookupPending = computed(() => props.lookup !== undefined && props.lookup.data === null)
const currentId = useCurrentId()

// The order is the rules' own: no column sorts.
const columns = computed((): DataColumn<Row>[] =>
  [
    { key: 'move', title: t('firewall.rule_list.columns.move'), value: () => '' },
    { key: 'enabled', title: t('firewall.rule_list.columns.enabled') },
    { key: 'log', title: t('firewall.rule_list.columns.log') },
    ...((props.columns ?? []) as DataColumn<Row>[]),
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

const selection = bulkSelectionSlice(
  () => filtered.value.filter(movable),
  (rule: Rule) => rule.id
)
/** The rule whose checkbox was clicked last, where a range with Shift starts. */
const lastPicked = ref<string>()
/** A click on a card's checkbox; with Shift, for all rules from the last one clicked, as in a table. */
function choose(rule: Rule, event: MouseEvent | KeyboardEvent) {
  const on = !selection.ids.includes(rule.id)
  const ids = filtered.value.filter(movable).map(({ id }) => id)
  const to = ids.indexOf(rule.id)
  const from = event.shiftKey && lastPicked.value ? ids.indexOf(lastPicked.value) : -1
  const range = from < 0 ? [rule.id] : ids.slice(Math.min(from, to), Math.max(from, to) + 1)
  for (const id of range) selection.set(id, on)
  lastPicked.value = rule.id
}
/** The chosen rules' ids, in the order they were chosen. */
const chosen = computed(() => selection.ids)
const canEnable = computed(() => selection.rows.some((rule) => !rule.enabled))
const canDisable = computed(() => selection.rows.some((rule) => rule.enabled))
const canLog = computed(() => selection.rows.some((rule) => !rule.log))
const canUnlog = computed(() => selection.rows.some((rule) => rule.log))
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

/** "Move here" shows on the rules that the chosen ones can go before. */
const canMoveHere = (rule: Rule) => chosen.value.length > 0 && accepts(chosen.value, rule)

const drag = useRuleDrag<Rule>({
  accepts,
  dragged: (rule) => (chosen.value.includes(rule.id) ? chosen.value : [rule.id]),
  drop: (ids, target) => void move.run(ids, target),
})

async function removeChosen() {
  if (!(await removeMany.run(chosen.value))) return
  selection.clear()
  // The drawer can't stay open on a rule that no longer exists.
  const open = route.params.id
  if (typeof open === 'string' && !list.rows.some((rule) => rule.id === open)) {
    await leaveUnasked(router, props.listPath)
  }
}
</script>

<template>
  <TableContainer
    :empty="list.empty"
    :error="error"
  >
    <template #empty>{{ empty }}</template>
    <template #toolbar>
      <TableToolbar
        :table="$slots.card ? undefined : table"
        refreshable
        :loading="list.loading"
        @refresh="refresh"
      >
        <slot name="filters" />
        <SearchField v-model="search" />
        <LoadErrorNotice
          v-if="categories.error || categoryOptions.length > 0"
          :error="categories.error"
        >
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
        </LoadErrorNotice>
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
    <template v-if="$slots.card">
      <v-checkbox
        v-if="!readonly && filtered.some(movable)"
        :model-value="selection.allSelected"
        :indeterminate="selection.someSelected"
        :label="$t('firewall.rule_list.select_all')"
        hide-details
        class="mb-2"
        @update:model-value="selection.setAll($event === true)"
      />
      <RuleCardGroups
        :groups="lookupPending ? [] : cardGroups"
        :caption="caption"
        :loading="list.loading || lookupPending"
      >
        <template #default="{ rule }">
          <RuleCard
            :rule="rule"
            :to="detailPath(rule)"
            :current="rule.id === currentId"
            :selected="chosen.includes(rule.id)"
            :drop-target="drag.isTarget(rule)"
            v-bind="drag.rowAttrs(rule)"
          >
            <template
              v-if="!readonly && movable(rule)"
              #start
            >
              <v-icon
                v-bind="drag.handleAttrs(rule)"
                :icon="mdiDragVertical"
                :title="$t('firewall.rule_list.drag')"
                class="cursor-grab"
                aria-hidden="true"
              />
              <v-checkbox-btn
                :model-value="chosen.includes(rule.id)"
                :aria-label="$t('app.table.select_row', { name: ruleName(rule) })"
                class="flex-grow-0"
                @click.stop="choose(rule, $event)"
              />
            </template>
            <template
              v-if="canMoveHere(rule)"
              #title
            >
              <RuleMoveHere
                :rule="rule"
                :chosen="chosenParams"
                :disabled="move.busy"
                @move="move.run(chosen, rule)"
              />
            </template>
            <slot
              name="card"
              :rule="rule"
            />
            <template #end>
              <RuleLogButton
                :rule="rule"
                :disabled="toggleLog.busy"
                @toggle="toggleLog.run([rule.id], $event)"
              />
              <RuleSwitch
                :rule="rule"
                :disabled="toggle.busy"
                hide-details
                class="flex-grow-0"
                @toggle="toggle.run([rule.id], $event)"
              />
            </template>
          </RuleCard>
        </template>
      </RuleCardGroups>
    </template>
    <DataTable
      v-else
      v-model:selected="selection.ids"
      :headers="table.headers"
      :items="rows"
      item-value="id"
      :caption="caption"
      :to="detailPath"
      :selectable="!readonly"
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
        <RuleMoveHere
          v-if="canMoveHere(item)"
          :rule="item"
          :chosen="chosenParams"
          :disabled="move.busy"
          @move="move.run(chosen, item)"
        />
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
        <RuleSwitch
          :rule="item"
          :disabled="toggle.busy"
          @toggle="toggle.run([item.id], $event)"
        />
      </template>
      <template #item.log="{ item }">
        <RuleLogButton
          :rule="item"
          :disabled="toggleLog.busy"
          @toggle="toggleLog.run([item.id], $event)"
        />
      </template>
      <template #item.description="{ item, to }">
        <RowLink
          :to="to"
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
    <BulkSelectionActions
      v-if="!readonly"
      :selected-count="selection.rows.length"
      @clear="selection.clear()"
    >
      <v-btn
        :prepend-icon="mdiCheckCircleOutline"
        :disabled="toggle.busy || !canEnable"
        @click="toggle.run(chosen, true)"
      >
        {{ $t('common.enable') }}
      </v-btn>
      <v-btn
        :prepend-icon="mdiCancel"
        :disabled="toggle.busy || !canDisable"
        @click="toggle.run(chosen, false)"
      >
        {{ $t('common.disable') }}
      </v-btn>
      <v-btn
        :prepend-icon="mdiBellOutline"
        :disabled="toggleLog.busy || !canLog"
        @click="toggleLog.run(chosen, true)"
      >
        {{ $t('firewall.rule_list.log_on') }}
      </v-btn>
      <v-btn
        :prepend-icon="mdiBellOffOutline"
        :disabled="toggleLog.busy || !canUnlog"
        @click="toggleLog.run(chosen, false)"
      >
        {{ $t('firewall.rule_list.log_off') }}
      </v-btn>
      <ConfirmingButton
        color="error"
        :prepend-icon="mdiDeleteOutline"
        :title="$t('firewall.rule_list.remove.title_selected', chosenParams)"
        :message="$t('firewall.rule_list.remove.message_selected', chosenParams)"
        :confirm-label="$t('common.remove')"
        :loading="removeMany.busy"
        @confirm="removeChosen"
      >
        {{ $t('common.remove') }}
      </ConfirmingButton>
    </BulkSelectionActions>
    <template
      v-if="!readonly"
      #add
    >
      <AddButton :to="createPath(listPath)">{{ add }}</AddButton>
    </template>
  </TableContainer>
</template>
