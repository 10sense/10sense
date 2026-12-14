<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import { BTd, BTh } from 'bootstrap-vue-next'
import ModelFields from '@/features/app/components/form/ModelFields.vue'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import StatusDot from '@/features/app/components/table/StatusDot.vue'
import { fieldKey } from '@/features/app/composables/useFieldText'
import SettingsForm from '@/features/settings/components/SettingsForm.vue'
import { formatList } from '@/lib/format'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import { enabledStatus } from '../../status'
import UnboundGate from '../components/UnboundGate.vue'
import { defaultAclFields } from '../fields'
import { useUnboundAclsStore } from '../stores/acls'
import { useUnboundServiceStore } from '../stores/service'
import { useUnboundSettingsStore } from '../stores/settings'

/** Access lists: the default action, then the lists that override it per network. */
const { list } = useUnboundAclsStore()
const { defaultAcl: form } = useUnboundSettingsStore()
const { apply, control: serviceControl } = useUnboundServiceStore()
const { t } = useTranslation()

onMounted(() => {
  void form.load()
  void list.load()
})

const error = computed(() => form.loadError ?? list.error)
const retry = () => Promise.all([form.load(), list.load()])
const fieldLabel = (field: string) => t(fieldKey('services.unbound.acls.default', field, 'label'))
</script>

<template>
  <ServicePage
    page="unbound"
    :control="serviceControl"
    :error="error"
    :retry="retry"
    :apply="apply"
  >
    <UnboundGate />
    <SettingsForm
      skeleton
      wide
      :form="form"
      id-prefix="unbound-acl"
      :field-label="fieldLabel"
    >
      <template #default="{ form: values, options, errors, required, valid }">
        <section
          class="card card-body pb-0 mb-3"
          :aria-label="$t('services.unbound.acls.default.title')"
        >
          <ModelFields
            :fields="defaultAclFields"
            :values="values"
            :options="options"
            :errors="errors"
            :required="required"
            :valid="valid"
            id-prefix="unbound-acl"
            text-base="services.unbound.acls.default"
            @update="(key, value) => (values[key] = value)"
          />
        </section>
      </template>
    </SettingsForm>
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.unbound.acls.empty') }}</template>
      <ListTable
        :caption="$t('services.unbound.acls.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.unboundAcls, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('services.unbound.acls.columns.name') }}</BTh>
          <BTh scope="col">{{ $t('services.unbound.acls.columns.action') }}</BTh>
          <BTh scope="col">{{ $t('services.unbound.acls.columns.networks') }}</BTh>
          <BTh scope="col">{{ $t('services.unbound.acls.columns.description') }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTh scope="row">
            <StatusDot :status="enabledStatus(row.enabled)" />
            <RowLink :to="to">{{ row.name }}</RowLink>
          </BTh>
          <BTd>{{ row.action }}</BTd>
          <BTd>{{ formatList(row.networks) || '–' }}</BTd>
          <BTd>{{ row.description }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.unboundAcls)">
          {{ $t('services.unbound.acls.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
