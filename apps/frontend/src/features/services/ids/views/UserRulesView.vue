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
import { useIdsServiceStore } from '../stores/service'
import { useIdsUserRulesStore } from '../stores/userRules'

/** Rules of one's own, by SSL fingerprint and addresses. */
const { list, toggle } = useIdsUserRulesStore()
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
      <template #empty>{{ $t('services.intrusion_detection.user_rules.empty') }}</template>
      <ActionError :action="toggle" />
      <ListTable
        :caption="$t('services.intrusion_detection.user_rules.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.idsUserRules, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{ $t('services.intrusion_detection.user_rules.columns.enabled') }}</BTh>
          <BTh scope="col">{{
            $t('services.intrusion_detection.user_rules.columns.description')
          }}</BTh>
          <BTh scope="col">{{ $t('services.intrusion_detection.user_rules.columns.action') }}</BTh>
          <BTh scope="col">{{ $t('services.intrusion_detection.user_rules.columns.source') }}</BTh>
          <BTh scope="col">{{
            $t('services.intrusion_detection.user_rules.columns.destination')
          }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTd>
            <BFormCheckbox
              :model-value="row.enabled"
              switch
              :disabled="toggle.busy"
              :aria-label="
                $t('services.intrusion_detection.user_rules.toggle', { name: row.description })
              "
              @update:model-value="toggle.run(row.id, $event === true, row.description)"
            />
          </BTd>
          <BTh scope="row">
            <RowLink :to="to">{{ row.description }}</RowLink>
          </BTh>
          <BTd>{{ row.action }}</BTd>
          <BTd>{{ row.source || $t('services.intrusion_detection.user_rules.any') }}</BTd>
          <BTd>{{ row.destination || $t('services.intrusion_detection.user_rules.any') }}</BTd>
        </template>
      </ListTable>
      <template #add>
        <AddButton :to="createPath(servicesPaths.idsUserRules)">
          {{ $t('services.intrusion_detection.user_rules.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
