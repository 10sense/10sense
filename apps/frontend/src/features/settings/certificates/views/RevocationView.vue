<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import LoadErrorNotice from '@/features/app/components/LoadErrorNotice.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { editPath, settingsPaths } from '../../paths'
import RevokedCount from '../components/RevokedCount.vue'
import { useRevocationStore } from '../stores/revocation'

/**
 * One row per authority. The table comes from the search at once; each row's
 * count is filled in when it arrives, and a count that fails leaves its cell empty
 * and the rest alone.
 */
const store = useRevocationStore()

onMounted(() => void store.list.load())
// Counts that have not started are of no use to a tab that is left.
onBeforeUnmount(() => store.counts.cancel())
</script>

<template>
  <TabPage>
    <LoadErrorNotice
      v-if="store.counts.error"
      :error="store.counts.error"
    />
    <!-- No add: a list belongs to an authority. -->
    <TableContainer
      :error="store.list.error"
      :empty="store.list.empty"
    >
      <template #empty>
        {{ $t('settings.certificates.revocation.empty') }}
        <v-btn
          variant="tonal"
          size="small"
          class="ms-2"
          :to="settingsPaths.certificatesAuthorities"
        >
          {{ $t('settings.certificates.revocation.open_authorities') }}
        </v-btn>
      </template>
      <ListTable
        :caption="$t('settings.certificates.revocation.caption')"
        :rows="store.list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(settingsPaths.certificatesRevocation, row.id)"
        :loading="store.list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('settings.certificates.revocation.columns.authority') }}</th>
          <th scope="col">{{ $t('settings.certificates.revocation.columns.revoked') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <RowLink :to="to">{{ row.name }}</RowLink>
          </th>
          <td>
            <RevokedCount
              :has-list="row.hasList"
              :count="store.counts.byId[row.id]"
            />
          </td>
        </template>
      </ListTable>
    </TableContainer>
  </TabPage>
</template>
