<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import { watchDebounced } from '@vueuse/core'
import { mdiPlus } from '@mdi/js'
import IpAddressLabel from '@/features/app/components/IpAddressLabel.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import ConfirmPopover from '@/features/app/components/ConfirmPopover.vue'
import RefreshButton from '@/features/app/components/RefreshButton.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import { counterText } from '../../aliases/models'
import FindReferences from '../components/FindReferences.vue'
import { entryCounters, useAliasTablesStore, type TableEntry } from '../stores/aliasTables'

/**
 * Upstream's Diagnostics › Aliases: the entries of one pf table (`?table=`),
 * live, paged, sorted and searched by the firewall. The table's choice, the
 * quick add and the lookup stay above the list, as a table may be empty.
 */
const store = useAliasTablesStore()
const route = useRoute()
const router = useRouter()
const { t } = useTranslation()
onMounted(() => void store.tables.load())

/** The table in the URL, else the first one; null while there is none. */
const selected = computed(() => {
  const name = route.query.table
  return typeof name === 'string' && name ? name : (store.tables.data?.[0] ?? null)
})
// The table asks for the page it shows (`update:options`): a table shown
// anew is a new table (its `key`), on the first page; so is a new search.
const page = ref(1)
watch(
  selected,
  (name) => {
    page.value = 1
    if (name !== null) store.show(name)
  },
  { immediate: true }
)
watchDebounced(
  () => store.search,
  () => (page.value === 1 ? void store.entries.reload() : (page.value = 1)),
  { debounce: 400 }
)

function pick(name: string) {
  void router.replace({ query: { ...route.query, table: name } })
}

/** The tables, with one from the URL that pf does not hold (now). */
const tableOptions = computed(() => {
  const names = store.tables.data ?? []
  const all = selected.value && !names.includes(selected.value) ? [selected.value, ...names] : names
  return all.map((name) => ({ value: name, label: name }))
})

function refresh() {
  void store.tables.load()
  if (selected.value !== null) void store.entries.reload()
}

/**
 * No table at all is empty too, once the firewall has said so. A search
 * without matches keeps the table, and its search field.
 */
const empty = computed(() => {
  if (selected.value === null) return store.tables.data ? true : null
  const { empty } = store.entries
  return store.search.trim() !== '' && empty !== null ? false : empty
})

/**
 * Why there are no entries to show: without a table, that the tables did not
 * load. With one, the tables' own error is the tab's, and the entries stay.
 */
const listError = computed(() =>
  selected.value === null ? store.tables.error : store.entries.error
)
const retryList = () => (selected.value === null ? store.tables.load() : store.entries.reload())

const address = ref('')
async function quickAdd() {
  const value = address.value.trim()
  if (value && selected.value !== null && (await store.add.run(selected.value, value)))
    address.value = ''
}

const columns = computed((): DataColumn<TableEntry>[] => [
  {
    // The firewall's field: the key a sort sends.
    key: 'ip',
    title: t('firewall.diagnostics.aliases.columns.address'),
    value: (row) => row.address,
    rowHeader: true,
    cellProps: { class: 'font-weight-regular text-break' },
  },
  ...entryCounters.map(
    ({ key, shown }): DataColumn<TableEntry> => ({
      key,
      title: t(`firewall.aliases.columns.${key}`),
      hidden: !shown,
    })
  ),
  {
    key: 'actions',
    title: t('firewall.diagnostics.aliases.columns.actions'),
    value: () => '',
    sortable: false,
  },
])
const table = useColumns(columns)
</script>

<template>
  <TabPage
    :error="selected === null ? null : store.tables.error"
    :retry="store.tables.load"
  >
    <div class="d-flex flex-wrap align-center ga-2 mb-4">
      <template v-if="tableOptions.length > 0">
        <label
          for="firewall-alias-tables-table"
          class="d-sr-only"
          >{{ $t('firewall.diagnostics.aliases.table') }}</label
        >
        <OptionSelect
          id="firewall-alias-tables-table"
          :model-value="selected ?? ''"
          :options="tableOptions"
          small
          @update:model-value="pick"
        />
      </template>
      <RefreshButton
        :loading="store.tables.loading || store.entries.loading"
        @click="refresh"
      />
      <v-form
        v-if="selected !== null"
        class="flex-grow-1"
        @submit.prevent="quickAdd"
      >
        <v-text-field
          v-model="address"
          max-width="24rem"
          :placeholder="$t('firewall.diagnostics.aliases.quick_add.label')"
          :aria-label="$t('firewall.diagnostics.aliases.quick_add.label')"
          autocomplete="off"
          spellcheck="false"
          hide-details
        >
          <template #append-inner>
            <v-btn
              type="submit"
              :icon="mdiPlus"
              :loading="store.add.busy"
              :aria-label="$t('firewall.diagnostics.aliases.quick_add.submit', { table: selected })"
              variant="text"
              size="small"
            />
          </template>
        </v-text-field>
      </v-form>
      <div
        class="ms-auto"
        aria-hidden="true"
      />
      <FindReferences @pick="pick" />
    </div>
    <ActionError :action="store.add" />
    <ActionError :action="store.flush" />
    <ActionError :action="store.removal" />

    <TableContainer
      :empty="empty"
      :error="listError"
      :retry="retryList"
    >
      <template #empty>
        {{
          selected === null
            ? $t('firewall.diagnostics.aliases.no_tables')
            : $t('firewall.diagnostics.aliases.empty', { table: selected })
        }}
      </template>
      <template
        v-if="selected !== null"
        #actions
      >
        <ConfirmPopover
          :title="$t('firewall.diagnostics.aliases.flush.title', { table: selected })"
          :message="$t('firewall.diagnostics.aliases.flush.message')"
          :confirm-label="$t('firewall.diagnostics.aliases.flush.label')"
          @confirm="store.flush.run(selected)"
        >
          <template #target="{ triggerAttrs }">
            <v-btn
              :loading="store.flush.busy"
              v-bind="triggerAttrs"
            >
              {{ $t('firewall.diagnostics.aliases.flush.label') }}
            </v-btn>
          </template>
        </ConfirmPopover>
      </template>
      <template #toolbar>
        <TableToolbar :table="table">
          <SearchField v-model="store.search" />
        </TableToolbar>
      </template>
      <DataTable
        v-if="selected !== null"
        :key="selected"
        v-model:page="page"
        :headers="table.headers"
        :items="store.entries.rows"
        item-value="address"
        :items-length="store.entries.total"
        :caption="$t('firewall.diagnostics.aliases.caption', { table: selected })"
        :loading="store.entries.loading"
        @update:options="store.entries.load"
      >
        <template #item.ip="{ item }">
          <IpAddressLabel
            :address="item.address"
            :context="{ name: 'address' }"
          />
        </template>
        <template
          v-for="{ key } in entryCounters"
          :key="key"
          #[`item.${key}`]="{ item }"
        >
          {{ counterText(key, item.counters[key]) }}
        </template>
        <template #item.actions="{ item: row }">
          <v-btn
            variant="text"
            size="small"
            class="text-error pa-0"
            :loading="store.removal.running === row.address"
            :disabled="store.removal.busy"
            @click="store.removal.run(row)"
          >
            {{ $t('common.remove')
            }}<span class="d-sr-only">
              {{
                $t('firewall.diagnostics.aliases.remove_suffix', {
                  address: row.address,
                  table: row.table,
                })
              }}</span
            >
          </v-btn>
        </template>
      </DataTable>
    </TableContainer>
  </TabPage>
</template>
