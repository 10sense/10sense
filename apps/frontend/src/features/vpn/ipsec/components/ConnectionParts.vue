<script setup lang="ts">
import { watch } from 'vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import { useMessage } from '@/lib/useMessage'
import { connectionPartPath } from '../../paths'
import { useChildrenStore } from '../stores/children'
import { useLocalsStore } from '../stores/locals'
import { useRemotesStore } from '../stores/remotes'

/** The authentication rounds and children of a saved IPsec connection, each opening its drawer. */
const props = defineProps<{ connection: string }>()

const { render } = useMessage()
const locals = useLocalsStore()
const remotes = useRemotesStore()
const children = useChildrenStore()

watch(
  () => props.connection,
  (id) => void Promise.all([locals.show(id), remotes.show(id), children.show(id)]),
  { immediate: true }
)
</script>

<template>
  <section class="mb-3">
    <h2 class="text-body-large font-weight-semibold mb-2">
      {{ $t('vpn.ipsec_local.part_title') }}
    </h2>
    <LoadErrorAlert
      v-if="locals.list.error"
      :message="render(locals.list.error)"
      @retry="locals.list.load"
    />
    <TableContainer :empty="locals.list.empty">
      <template #empty>{{ $t('vpn.ipsec_local.empty') }}</template>
      <ListTable
        :caption="$t('vpn.ipsec_local.caption', { title: $t('vpn.ipsec.title') })"
        :rows="locals.list.rows"
        :row-key="(round) => round.id"
        :row-enabled="(round) => round.enabled"
        :to="(round) => connectionPartPath(connection, 'local', round.id)"
        :is-current="() => false"
        :loading="locals.list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('vpn.ipsec_local.columns.description') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_local.columns.round') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_local.columns.auth') }}</th>
        </template>
        <template #row="{ row, to }">
          <th
            scope="row"
            class="text-no-wrap"
          >
            <RowLink
              :enabled="row.enabled"
              :to="to"
              >{{ row.description || row.auth }}</RowLink
            >
          </th>
          <td>{{ row.round }}</td>
          <td>{{ row.auth }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="connectionPartPath(connection, 'local')">
          {{ $t('vpn.ipsec_local.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </section>

  <section class="mb-3">
    <h2 class="text-body-large font-weight-semibold mb-2">
      {{ $t('vpn.ipsec_remote.part_title') }}
    </h2>
    <LoadErrorAlert
      v-if="remotes.list.error"
      :message="render(remotes.list.error)"
      @retry="remotes.list.load"
    />
    <TableContainer :empty="remotes.list.empty">
      <template #empty>{{ $t('vpn.ipsec_remote.empty') }}</template>
      <ListTable
        :caption="$t('vpn.ipsec_remote.caption', { title: $t('vpn.ipsec.title') })"
        :rows="remotes.list.rows"
        :row-key="(round) => round.id"
        :row-enabled="(round) => round.enabled"
        :to="(round) => connectionPartPath(connection, 'remote', round.id)"
        :is-current="() => false"
        :loading="remotes.list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('vpn.ipsec_remote.columns.description') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_remote.columns.round') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_remote.columns.auth') }}</th>
        </template>
        <template #row="{ row, to }">
          <th
            scope="row"
            class="text-no-wrap"
          >
            <RowLink
              :enabled="row.enabled"
              :to="to"
              >{{ row.description || row.auth }}</RowLink
            >
          </th>
          <td>{{ row.round }}</td>
          <td>{{ row.auth }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="connectionPartPath(connection, 'remote')">
          {{ $t('vpn.ipsec_remote.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </section>

  <section class="mb-3">
    <h2 class="text-body-large font-weight-semibold mb-2">
      {{ $t('vpn.ipsec_child.part_title') }}
    </h2>
    <LoadErrorAlert
      v-if="children.list.error"
      :message="render(children.list.error)"
      @retry="children.list.load"
    />
    <TableContainer :empty="children.list.empty">
      <template #empty>{{ $t('vpn.ipsec_child.empty') }}</template>
      <ListTable
        :caption="$t('vpn.ipsec_child.caption', { title: $t('vpn.ipsec.title') })"
        :rows="children.list.rows"
        :row-key="(child) => child.id"
        :row-enabled="(child) => child.enabled"
        :to="(child) => connectionPartPath(connection, 'child', child.id)"
        :is-current="() => false"
        :loading="children.list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('vpn.ipsec_child.columns.description') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_child.columns.local_ts') }}</th>
          <th scope="col">{{ $t('vpn.ipsec_child.columns.remote_ts') }}</th>
        </template>
        <template #row="{ row, to }">
          <th
            scope="row"
            class="text-no-wrap"
          >
            <RowLink
              :enabled="row.enabled"
              :to="to"
              >{{ row.description || row.id }}</RowLink
            >
          </th>
          <td>{{ row.localTs }}</td>
          <td>{{ row.remoteTs }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="connectionPartPath(connection, 'child')">
          {{ $t('vpn.ipsec_child.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </section>
</template>
