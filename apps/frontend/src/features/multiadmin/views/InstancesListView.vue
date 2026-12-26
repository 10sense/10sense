<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import CreateLink from '../components/CreateLink.vue'
import { instanceRowStatus } from '@/features/app/components/instanceStatus'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import { useInstanceStore } from '@/store/instanceStore'
import type { Instance } from '@shared/zod/multiadmin/instance.dto'
import { instancesPath } from '../paths'
import { useLoadFailure } from '@/features/app/composables/useLoadFailure'

/** Multi-admin: the managed firewalls. */
const instances = useInstanceStore()
const router = useRouter()

async function load() {
  await instances.list.load()
  await instances.refreshStatuses()
}
onMounted(load)
useLoadFailure(() => instances.list.error, load)

const editPath = (instance: Instance) => `${instancesPath}/edit/${instance.id}`
const statusOf = (instance: Instance) => instanceRowStatus(instances.statuses[instance.id])

/** A click on a row connects; a disabled instance can only be edited. */
function openRow(instance: Instance) {
  if (instance.enabled) instances.connect(instance.id)
  else void router.push(editPath(instance))
}
</script>

<template>
  <div>
    <h1 class="text-title-large mb-3">{{ $t('multiadmin.title') }}</h1>
    <TableContainer
      :empty="instances.list.empty"
      :denied="instances.list.denied"
    >
      <template #empty>{{ $t('multiadmin.instances.empty') }}</template>
      <ListTable
        :caption="$t('multiadmin.instances.caption')"
        :rows="instances.list.rows"
        :row-key="(r) => r.id"
        :on-row-click="openRow"
        :row-class="(r) => ({ 'text-medium-emphasis': !r.enabled })"
        :loading="instances.list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('multiadmin.instances.columns.name') }}</th>
          <th scope="col">{{ $t('multiadmin.instances.columns.url') }}</th>
          <th scope="col">{{ $t('multiadmin.instances.columns.enabled') }}</th>
          <th scope="col">
            <span class="d-sr-only">{{ $t('multiadmin.instances.columns.actions') }}</span>
          </th>
        </template>
        <template #row="{ row }">
          <th scope="row">
            <template v-if="row.enabled">
              <StatusDot :status="statusOf(row)" />
              <!-- The row's action for keyboard and screen-reader users. -->
              <v-btn
                variant="text"
                class="row-name"
                :aria-label="$t('multiadmin.instances.connect_to', { name: row.name })"
                @click="instances.connect(row.id)"
              >
                {{ row.name }}
              </v-btn>
            </template>
            <!-- A StatusDot's space: the names of disabled instances stay aligned. -->
            <template v-else
              ><v-icon
                size="12"
                class="me-2"
                aria-hidden="true"
              />{{ row.name }}</template
            >
          </th>
          <td>{{ row.url }}</td>
          <td>{{ row.enabled ? $t('common.yes') : $t('common.no') }}</td>
          <td class="text-end text-no-wrap">
            <v-btn
              :to="editPath(row)"
              variant="outlined"
              size="small"
              :aria-label="$t('multiadmin.instances.edit_named', { name: row.name })"
            >
              {{ $t('multiadmin.instances.edit') }}
            </v-btn>
          </td>
        </template>
      </ListTable>
    </TableContainer>
    <CreateLink :to="`${instancesPath}/create`">
      {{ $t('multiadmin.instances.add') }}
    </CreateLink>
  </div>
</template>

<style scoped>
/* CSS kept: Vuetify has no button that reads as plain text. A button that
   reads as the row's name. */
.row-name {
  padding: 0;
  border: 0;
  color: inherit;
  font-weight: inherit;
  text-decoration: none;
  vertical-align: baseline;
}
.row-name:hover {
  text-decoration: underline;
}
</style>
