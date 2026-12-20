<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import SearchField from '@/features/app/components/form/SearchField.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import DataTable from '@/features/app/components/table/DataTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TableToolbar from '@/features/app/components/table/TableToolbar.vue'
import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'
import TabPage from '@/features/app/components/TabPage.vue'
import { createPath, editPath, firewallPaths } from '../../paths'
import { useGroupsStore, type Group } from '../stores/groups'

/**
 * Interface groups (group.volt), by name. The built-in groups (OpenVPN, IPsec,
 * WireGuard) are listed but open nothing: they can't be edited.
 */
const { list } = useGroupsStore()
const { t } = useTranslation()
onMounted(() => void list.load())

const search = ref('')
const needle = computed(() => search.value.trim().toLowerCase())
const rows = computed(() =>
  list.rows.filter((row) =>
    [row.name, row.members, row.description].some((text) =>
      text.toLowerCase().includes(needle.value)
    )
  )
)

const columns = computed((): DataColumn<Group>[] => [
  { key: 'name', title: t('firewall.groups.columns.name'), rowHeader: true },
  { key: 'members', title: t('firewall.groups.columns.members') },
  { key: 'sequence', title: t('firewall.groups.columns.sequence') },
  { key: 'description', title: t('firewall.groups.columns.description') },
])
const table = useColumns(columns)
</script>

<template>
  <TabPage
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('firewall.groups.empty') }}</template>
      <template #toolbar>
        <TableToolbar
          :table="table"
          refreshable
          :loading="list.loading"
          @refresh="list.load()"
        >
          <SearchField v-model="search" />
        </TableToolbar>
      </template>
      <DataTable
        :headers="table.headers"
        :items="rows"
        item-value="id"
        :caption="$t('firewall.groups.caption')"
        :to="(row) => (row.builtIn ? undefined : editPath(firewallPaths.groups, row.id))"
        :loading="list.loading"
      >
        <template #item.name="{ item, to }">
          <RowLink :to="to">{{ item.name }}</RowLink>
        </template>
      </DataTable>
      <template #add>
        <AddButton :to="createPath(firewallPaths.groups)">
          {{ $t('firewall.groups.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabPage>
</template>
