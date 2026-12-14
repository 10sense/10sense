<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { BButton, BTd, BTh } from 'bootstrap-vue-next'
import CreateLink from '@/features/app/components/CreateLink.vue'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import { instanceRowStatus } from '@/features/app/components/instanceStatus'
import ListTable from '@/features/app/components/table/ListTable.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import { useMessage } from '@/lib/useMessage'
import { useInstanceStore } from '@/store/instanceStore'
import type { Instance } from '@shared/zod/multiadmin/instance.dto'
import { instancesPath } from '../paths'

/** Multi-admin: the managed firewalls. */
const instances = useInstanceStore()
const { render } = useMessage()
const router = useRouter()

onMounted(async () => {
  await instances.list.load()
  await instances.refreshStatuses()
})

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
    <h1 class="h5 mb-3">{{ $t('multiadmin.title') }}</h1>
    <div role="alert">
      <LoadErrorAlert
        v-if="instances.list.error"
        :message="render(instances.list.error)"
        @retry="instances.list.load()"
      />
    </div>
    <ListTable
      :caption="$t('multiadmin.instances.caption')"
      :rows="instances.list.rows"
      :row-key="(r) => r.id"
      :on-row-click="openRow"
      :row-class="(r) => ({ 'is-faded': !r.enabled })"
      :loading="instances.list.loading"
      :empty-text="instances.list.error ? undefined : $t('multiadmin.instances.empty')"
    >
      <template #header>
        <BTh scope="col">{{ $t('multiadmin.instances.columns.name') }}</BTh>
        <BTh scope="col">{{ $t('multiadmin.instances.columns.url') }}</BTh>
        <BTh scope="col">{{ $t('multiadmin.instances.columns.enabled') }}</BTh>
        <BTh scope="col">
          <span class="visually-hidden">{{ $t('multiadmin.instances.columns.actions') }}</span>
        </BTh>
      </template>
      <template #row="{ row }">
        <BTh scope="row">
          <template v-if="row.enabled">
            <StatusDot :status="statusOf(row)" />
            <!-- The row's action for keyboard and screen-reader users. -->
            <BButton
              variant="link"
              class="row-name"
              :aria-label="$t('multiadmin.instances.connect_to', { name: row.name })"
              @click="instances.connect(row.id)"
            >
              {{ row.name }}
            </BButton>
          </template>
          <!-- The space keeps the names of disabled instances aligned. -->
          <template v-else><span class="dot-space" />{{ row.name }}</template>
        </BTh>
        <BTd>{{ row.url }}</BTd>
        <BTd>{{ row.enabled ? $t('common.yes') : $t('common.no') }}</BTd>
        <BTd class="text-end text-nowrap">
          <RouterLink
            :to="editPath(row)"
            class="btn btn-sm btn-outline-secondary"
            :aria-label="$t('multiadmin.instances.edit_named', { name: row.name })"
          >
            {{ $t('multiadmin.instances.edit') }}
          </RouterLink>
        </BTd>
      </template>
    </ListTable>
    <CreateLink :to="`${instancesPath}/create`">
      {{ $t('multiadmin.instances.add') }}
    </CreateLink>
  </div>
</template>

<style scoped>
/* A button that reads as the row's name. */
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
/* The width of a StatusDot and its margin. */
.dot-space {
  display: inline-block;
  width: 1.1rem;
}
</style>
