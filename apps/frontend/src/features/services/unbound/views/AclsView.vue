<script setup lang="ts">
import { onMounted } from 'vue'
import FormFields from '@/features/app/components/form/FormFields.vue'
import type { SettingsModel } from '@/features/app/components/form/settingsLayout'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import { formatList } from '@/lib/format'
import DeniedNotice from '@/features/app/components/DeniedNotice.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import UnboundGate from '../components/UnboundGate.vue'
import { defaultAclFields } from '../fields'
import { useUnboundAclsStore } from '../stores/acls'
import { useUnboundSettingsStore } from '../stores/settings'

/** Access lists: the default action, then the lists that override it per network. */
const { list } = useUnboundAclsStore()
const { defaultAcl: form } = useUnboundSettingsStore()

onMounted(() => {
  void form.load()
  void list.load()
})

const model: SettingsModel = { fields: defaultAclFields, textBase: 'services.unbound.acls.default' }
</script>

<template>
  <TabPage :error="[form.loadError, list.error]">
    <UnboundGate />
    <DeniedNotice
      v-if="form.denied"
      :error="form.loadError"
    />
    <SettingsForm
      :form="form"
      id-prefix="unbound-acl"
      :model="model"
    >
      <v-card
        :aria-label="$t('services.unbound.acls.default.title')"
        class="mb-5"
      >
        <v-card-item>
          <FormFields />
        </v-card-item>
      </v-card>
    </SettingsForm>
    <TableContainer
      :empty="list.empty"
      :denied="list.denied"
    >
      <template #empty>{{ $t('services.unbound.acls.empty') }}</template>
      <ListTable
        :caption="$t('services.unbound.acls.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :row-enabled="(row) => row.enabled"
        :to="(row) => editPath(servicesPaths.unboundAcls, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <th scope="col">{{ $t('services.unbound.acls.columns.name') }}</th>
          <th scope="col">{{ $t('services.unbound.acls.columns.action') }}</th>
          <th scope="col">{{ $t('services.unbound.acls.columns.networks') }}</th>
          <th scope="col">{{ $t('services.unbound.acls.columns.description') }}</th>
        </template>
        <template #row="{ row, to }">
          <th scope="row">
            <RowLink
              :enabled="row.enabled"
              :to="to"
              >{{ row.name }}</RowLink
            >
          </th>
          <td>{{ row.action }}</td>
          <td>{{ formatList(row.networks) || '–' }}</td>
          <td>{{ row.description }}</td>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.unboundAcls)">
          {{ $t('services.unbound.acls.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </TabPage>
</template>
