<script setup lang="ts">
import { watch } from 'vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import { useMessage } from '@/lib/useMessage'
import { enabledStatus } from '../../enabledStatus'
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
    <h2 class="fs-6 fw-semibold mb-2">{{ $t('vpn.ipsec_local.part_title') }}</h2>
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
        :to="(round) => connectionPartPath(connection, 'local', round.id)"
        :is-current="() => false"
        :loading="locals.list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('vpn.ipsec_local.columns.description') }}</BTh>
          <BTh scope="col">{{ $t('vpn.ipsec_local.columns.round') }}</BTh>
          <BTh scope="col">{{ $t('vpn.ipsec_local.columns.auth') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh
            scope="row"
            class="text-nowrap"
          >
            <StatusDot :status="enabledStatus(row.enabled)" />
            <RowLink :to="to">{{ row.description || row.auth }}</RowLink>
          </BTh>
          <BTd>{{ row.round }}</BTd>
          <BTd>{{ row.auth }}</BTd>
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
    <h2 class="fs-6 fw-semibold mb-2">{{ $t('vpn.ipsec_remote.part_title') }}</h2>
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
        :to="(round) => connectionPartPath(connection, 'remote', round.id)"
        :is-current="() => false"
        :loading="remotes.list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('vpn.ipsec_remote.columns.description') }}</BTh>
          <BTh scope="col">{{ $t('vpn.ipsec_remote.columns.round') }}</BTh>
          <BTh scope="col">{{ $t('vpn.ipsec_remote.columns.auth') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh
            scope="row"
            class="text-nowrap"
          >
            <StatusDot :status="enabledStatus(row.enabled)" />
            <RowLink :to="to">{{ row.description || row.auth }}</RowLink>
          </BTh>
          <BTd>{{ row.round }}</BTd>
          <BTd>{{ row.auth }}</BTd>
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
    <h2 class="fs-6 fw-semibold mb-2">{{ $t('vpn.ipsec_child.part_title') }}</h2>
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
        :to="(child) => connectionPartPath(connection, 'child', child.id)"
        :is-current="() => false"
        :loading="children.list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('vpn.ipsec_child.columns.description') }}</BTh>
          <BTh scope="col">{{ $t('vpn.ipsec_child.columns.local_ts') }}</BTh>
          <BTh scope="col">{{ $t('vpn.ipsec_child.columns.remote_ts') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh
            scope="row"
            class="text-nowrap"
          >
            <StatusDot :status="enabledStatus(row.enabled)" />
            <RowLink :to="to">{{ row.description || row.id }}</RowLink>
          </BTh>
          <BTd>{{ row.localTs }}</BTd>
          <BTd>{{ row.remoteTs }}</BTd>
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
