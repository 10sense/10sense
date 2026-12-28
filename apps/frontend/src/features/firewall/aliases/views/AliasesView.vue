<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTranslation } from 'i18next-vue'
import ActionError from '@/features/app/components/ActionError.vue'
import { leaveUnasked } from '@/features/app/leaveGuard'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import BulkSelectionActions from '@/features/app/components/BulkSelectionActions.vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import Notice from '@/features/app/components/Notice.vue'
import OptionsSelect from '@/features/app/components/form/OptionsSelect.vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import ImportExport from '@/features/app/components/table/ImportExport.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import TabPage from '@/features/app/components/TabPage.vue'
import { formatNumber } from '@/lib/format'
import { bulkSelectionSlice } from '@/store/slices'
import { createPath, editPath, firewallPaths } from '../../paths'
import TableSizeBar from '../components/TableSizeBar.vue'
import { aliasCounters, aliasTypes, counterText } from '../models'
import { useAliasesStore, type Alias } from '../stores/aliases'
import { useGeoipStore } from '../stores/geoip'
import {
  mdiCancel,
  mdiCheckCircleOutline,
  mdiCircle,
  mdiDeleteOutline,
  mdiDownload,
  mdiShuffleVariant,
} from '@mdi/js'

/**
 * The aliases (alias.volt), by name: searched, and filtered by type and
 * category. The system aliases (bogons, the interface networks) are listed
 * but open nothing and can't be chosen. The chosen ones can be
 * enabled, disabled, exported or removed together.
 */
const store = useAliasesStore()
const { list, categories, toggle } = store
const geoip = useGeoipStore()
const { t } = useTranslation()
const route = useRoute()
const router = useRouter()
onMounted(() => {
  void list.load()
  void categories.load()
  // For the notice that GeoIP aliases have no source.
  if (!geoip.form.form && !geoip.form.loading) void geoip.form.load()
})

const typeLabel = (type: string) =>
  (aliasTypes as readonly string[]).includes(type)
    ? t(`firewall.aliases.types.${type as (typeof aliasTypes)[number]}`)
    : type

const search = ref('')
const types = ref<string[]>([])
const picked = ref<string[]>([])
const typeOptions = computed(() =>
  aliasTypes.map((type) => ({ value: type, label: typeLabel(type) }))
)
const categoryOptions = computed(() =>
  (categories.data ?? []).map(({ id, name }) => ({ value: id, label: name }))
)
/** None while the categories did not load: the notice at the filter says why. */
const categoryOf = computed(
  () => new Map((categories.error ? [] : (categories.data ?? [])).map((c) => [c.id, c]))
)
/** The row's categories that have a color, as dots after its name. */
const dots = (row: Alias) =>
  row.categories.flatMap((id) => {
    const category = categoryOf.value.get(id)
    return category?.color ? [category] : []
  })

const needle = computed(() => search.value.trim().toLowerCase())
const rows = computed(() =>
  list.rows.filter(
    (row) =>
      (types.value.length === 0 || types.value.includes(row.type)) &&
      (picked.value.length === 0 || row.categories.some((id) => picked.value.includes(id))) &&
      [row.name, row.description, ...row.content].some((text) =>
        text.toLowerCase().includes(needle.value)
      )
  )
)

/** A count, or a dash where the table is not loaded. */
const number = (value: number | null) => (value === null ? '–' : formatNumber(value))
/** Upstream's timestamp without its fraction of a second. */
const time = (value: string) => value.split('.')[0]!.replace('T', ' ')

const columns = computed((): DataColumn<Alias>[] => [
  { key: 'enabled', title: t('firewall.aliases.columns.enabled'), sortable: false },
  { key: 'name', title: t('firewall.aliases.columns.name'), rowHeader: true },
  { key: 'type', title: t('firewall.aliases.columns.type'), value: (row) => typeLabel(row.type) },
  { key: 'description', title: t('firewall.aliases.columns.description') },
  {
    key: 'content',
    title: t('firewall.aliases.columns.content'),
    value: (row) => row.content.join(', '),
    cellProps: { class: 'text-break' },
  },
  { key: 'expire', title: t('firewall.aliases.columns.expire') },
  { key: 'loaded', title: t('firewall.aliases.columns.loaded'), value: (row) => row.loaded ?? -1 },
  {
    key: 'updated',
    title: t('firewall.aliases.columns.updated'),
    value: (row) => time(row.updated),
  },
  ...aliasCounters.map(
    ({ key, shown }): DataColumn<Alias> => ({
      key,
      title: t(`firewall.aliases.columns.${key}`),
      value: (row) => row.counters[key] ?? -1,
      hidden: !shown,
    })
  ),
])
const table = useColumns(columns)
const detailPath = (row: Alias) =>
  row.system ? undefined : editPath(firewallPaths.aliasesList, row.id)

const selection = bulkSelectionSlice(
  () => rows.value.filter((row) => !row.system),
  (row: Alias) => row.id
)
const selectedIds = computed(() => selection.rows.map((row) => row.id))
const canEnable = computed(() => selection.rows.some((row) => !row.enabled))
const canDisable = computed(() => selection.rows.some((row) => row.enabled))
// One message for one or several aliases: the plural is the catalog's business.
const removeParams = computed(() => ({
  count: selection.rows.length,
  name: selection.rows[0]?.name ?? '',
}))

async function removeSelected() {
  if (!(await store.removeMany.run(selectedIds.value))) return
  selection.clear()
  // The drawer can't stay open on an alias that no longer exists.
  const open = route.params.id
  if (typeof open === 'string' && !list.rows.some((row) => row.id === open)) {
    await leaveUnasked(router, firewallPaths.aliasesList)
  }
}
</script>

<template>
  <TabPage>
    <Notice
      v-if="geoip.unsourced"
      variant="warning"
      class="mb-3"
    >
      {{ $t('firewall.aliases.geoip_unsourced') }}
      <router-link :to="firewallPaths.aliasesGeoip">{{
        $t('firewall.aliases.geoip_unsourced_link')
      }}</router-link>
    </Notice>
    <TableSizeBar />
    <TableContainer
      :error="list.error"
      :empty="list.empty"
    >
      <template #empty>{{ $t('firewall.aliases.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="list.loading"
          @refresh="store.reload()"
        >
          <SearchField v-model="search" />
          <label
            for="firewall-aliases-types"
            class="d-sr-only"
            >{{ $t('firewall.aliases.filter.type') }}</label
          >
          <OptionsSelect
            id="firewall-aliases-types"
            v-model="types"
            :options="typeOptions"
            :placeholder="$t('firewall.aliases.filter.all_types')"
          />
          <LoadErrorNotice
            v-if="categories.error || categoryOptions.length > 0"
            :error="categories.error"
          >
            <label
              for="firewall-aliases-categories"
              class="d-sr-only"
              >{{ $t('firewall.aliases.filter.category') }}</label
            >
            <OptionsSelect
              id="firewall-aliases-categories"
              v-model="picked"
              :options="categoryOptions"
              :placeholder="$t('firewall.aliases.filter.all_categories')"
            />
          </LoadErrorNotice>
          <template #tools>
            <ImportExport
              format="json"
              :importer="store.importer"
              :exporter="store.exportAll"
            />
          </template>
        </TableToolbar>
      </template>
      <ActionError :action="toggle" />
      <ActionError :action="store.removeMany" />
      <DataTable
        v-model:selected="selection.ids"
        :headers="table.headers"
        :items="rows"
        item-value="id"
        :caption="$t('firewall.aliases.caption')"
        :to="detailPath"
        selectable
        :item-selectable="(row: Alias) => !row.system"
        :row-enabled="(row) => row.enabled"
        :loading="list.loading"
      >
        <template #item.enabled="{ item }">
          <v-switch
            :model-value="item.enabled"
            :disabled="item.system || toggle.busy"
            :aria-label="$t('firewall.aliases.toggle', { name: item.name })"
            @update:model-value="toggle.run([item.id], $event === true)"
          />
        </template>
        <template #item.name="{ item, to }">
          <RowLink
            :to="to"
            :enabled="item.enabled"
            >{{ item.name }}</RowLink
          >
          <v-icon
            v-for="category in dots(item)"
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
        <template #item.content="{ item }">
          <span v-if="item.dynamic">
            <v-icon
              :icon="mdiShuffleVariant"
              size="small"
              aria-hidden="true"
            />
            {{ $t('firewall.aliases.dynamic') }}
          </span>
          <template v-else>{{ item.content.join(', ') }}</template>
        </template>
        <template #item.loaded="{ item }">{{ number(item.loaded) }}</template>
        <template
          v-for="{ key } in aliasCounters"
          :key="key"
          #[`item.${key}`]="{ item }"
        >
          {{ counterText(key, item.counters[key]) }}
        </template>
      </DataTable>
      <BulkSelectionActions
        :selected-count="selection.rows.length"
        @clear="selection.clear()"
      >
        <v-btn
          :prepend-icon="mdiCheckCircleOutline"
          :disabled="toggle.busy || !canEnable"
          @click="toggle.run(selectedIds, true)"
        >
          {{ $t('common.enable') }}
        </v-btn>
        <v-btn
          :prepend-icon="mdiCancel"
          :disabled="toggle.busy || !canDisable"
          @click="toggle.run(selectedIds, false)"
        >
          {{ $t('common.disable') }}
        </v-btn>
        <v-btn
          :prepend-icon="mdiDownload"
          :disabled="store.exportSome.busy"
          @click="store.exportSome.run(selectedIds)"
        >
          {{ $t('firewall.aliases.export_selected') }}
        </v-btn>
        <ConfirmingButton
          color="error"
          :prepend-icon="mdiDeleteOutline"
          :title="$t('firewall.aliases.remove.title_selected', removeParams)"
          :message="$t('firewall.aliases.remove.message_selected', removeParams)"
          :confirm-label="$t('common.remove')"
          :loading="store.removeMany.busy"
          @confirm="removeSelected"
        >
          {{ $t('common.remove') }}
        </ConfirmingButton>
      </BulkSelectionActions>
      <template #add>
        <AddButton :to="createPath(firewallPaths.aliasesList)">
          {{ $t('firewall.aliases.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabPage>
</template>
