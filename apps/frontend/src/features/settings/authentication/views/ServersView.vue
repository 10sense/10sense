<script setup lang="ts">
import { onMounted } from 'vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { editPath, settingsPaths } from '../../paths'
import { useAuthServersStore } from '../stores/servers'

// Authentication / Servers (legacy system_authservers.php). The drawer of the local database has the
// password policy of the local accounts.
const { list } = useAuthServersStore()
onMounted(() => void list.load())
</script>

<template>
  <TabPage
    :error="list.error"
    :retry="list.load"
  >
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('settings.authentication.servers.empty') }}</template>
      <ListTable
        :caption="$t('settings.authentication.servers.caption')"
        :rows="list.rows"
        :row-key="(server) => server.id || server.name"
        :to="
          (server) =>
            server.editable ? editPath(settingsPaths.authenticationServers, server.id) : undefined
        "
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('settings.authentication.servers.columns.name') }}</th>
          <th scope="col">{{ $t('settings.authentication.servers.columns.type') }}</th>
          <th scope="col">{{ $t('settings.authentication.servers.columns.host') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <RowLink
              v-if="to"
              :to="to"
              >{{ row.name }}</RowLink
            >
            <template v-else>{{ row.name }}</template>
          </th>
          <td>{{ row.description }}</td>
          <td>{{ row.host || '–' }}</td>
        </template>
      </ListTable>
    </TableContainer>
  </TabPage>
</template>
