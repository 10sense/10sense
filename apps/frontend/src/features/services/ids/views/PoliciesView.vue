<script setup lang="ts">
import { onMounted } from 'vue'
import { BFormCheckbox, BTd, BTh } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import ActionError from '@/features/settings/components/common/ActionError.vue'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import IdsGate from '../components/IdsGate.vue'
import { useIdsPoliciesStore } from '../stores/policies'
import { useIdsServiceStore } from '../stores/service'

/** The policies, in the order they apply: the first that matches a rule sets its action. */
const { list, toggle } = useIdsPoliciesStore()
const { apply, control } = useIdsServiceStore()
onMounted(() => void list.load())
</script>

<template>
  <ServicePage
    page="ids"
    :control="control"
    :error="list.error"
    :retry="list.load"
    :apply="apply"
  >
    <IdsGate />
    <TableContainer :empty="list.empty">
      <template #empty>{{ $t('services.intrusion_detection.policies.empty') }}</template>
      <ActionError :action="toggle" />
      <ListTable
        :caption="$t('services.intrusion_detection.policies.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.idsPolicies, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('services.intrusion_detection.policies.columns.enabled') }}</BTh>
          <BTh scope="col">{{
            $t('services.intrusion_detection.policies.columns.description')
          }}</BTh>
          <BTh scope="col">{{ $t('services.intrusion_detection.policies.columns.prio') }}</BTh>
          <BTh scope="col">{{ $t('services.intrusion_detection.policies.columns.rulesets') }}</BTh>
          <BTh scope="col">{{ $t('services.intrusion_detection.policies.columns.action') }}</BTh>
          <BTh scope="col">{{
            $t('services.intrusion_detection.policies.columns.new_action')
          }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTd>
            <BFormCheckbox
              :model-value="row.enabled"
              switch
              :disabled="toggle.busy"
              :aria-label="
                $t('services.intrusion_detection.policies.toggle', { name: row.description })
              "
              @update:model-value="toggle.run(row.id, $event === true, row.description)"
            />
          </BTd>
          <BTh scope="row">
            <RowLink :to="to">{{ row.description }}</RowLink>
          </BTh>
          <BTd>{{ row.prio }}</BTd>
          <BTd class="text-break">{{
            row.rulesets || $t('services.intrusion_detection.policies.all_rulesets')
          }}</BTd>
          <BTd>{{ row.action || $t('services.intrusion_detection.policies.any_action') }}</BTd>
          <BTd>{{ row.newAction }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.idsPolicies)">
          {{ $t('services.intrusion_detection.policies.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
