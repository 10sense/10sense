<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { BFormCheckbox, BLink, BTd, BTh } from 'bootstrap-vue-next'
import AddButton from '@/features/app/components/table/AddButton.vue'
import ListTable from '@/features/app/components/table/ListTable.vue'
import RowLink from '@/features/app/components/table/RowLink.vue'
import TableContainer from '@/features/app/components/table/TableContainer.vue'
import ActionError from '@/features/settings/components/common/ActionError.vue'
import Notice from '@/features/settings/components/common/Notice.vue'
import ServicePage from '../../components/ServicePage.vue'
import { createPath, editPath, servicesPaths } from '../../paths'
import IdsGate from '../components/IdsGate.vue'
import { useIdsAdjustmentsStore } from '../stores/adjustments'
import { useIdsServiceStore } from '../stores/service'

/** Changes to single rules, by SID. */
const { list, toggle } = useIdsAdjustmentsStore()
const { apply, control } = useIdsServiceStore()
onMounted(() => void list.load())

/** Upstream's check_policy_rule: past 100, policies keep the configuration small. */
const tooMany = computed(() => list.rows.length > 100)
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
      <template #empty>{{ $t('services.intrusion_detection.adjustments.empty') }}</template>
      <ActionError :action="toggle" />
      <ListTable
        :caption="$t('services.intrusion_detection.adjustments.caption')"
        :rows="list.rows"
        :row-key="(row) => row.id"
        :to="(row) => editPath(servicesPaths.idsAdjustments, row.id)"
        :loading="list.loading"
      >
        <template #header>
          <BTh scope="col">{{
            $t('services.intrusion_detection.adjustments.columns.enabled')
          }}</BTh>
          <BTh scope="col">{{ $t('services.intrusion_detection.adjustments.columns.sid') }}</BTh>
          <BTh scope="col">{{ $t('services.intrusion_detection.adjustments.columns.action') }}</BTh>
          <BTh scope="col">{{
            $t('services.intrusion_detection.adjustments.columns.message')
          }}</BTh>
        </template>
        <template #row="{ row, to }">
          <BTd>
            <BFormCheckbox
              :model-value="row.enabled"
              switch
              :disabled="toggle.busy"
              :aria-label="$t('services.intrusion_detection.adjustments.toggle', { name: row.sid })"
              @update:model-value="toggle.run(row.id, $event === true, row.sid)"
            />
          </BTd>
          <BTh scope="row">
            <RowLink :to="to">{{ row.sid }}</RowLink>
          </BTh>
          <BTd>{{ row.action }}</BTd>
          <BTd>
            <template v-if="row.message">{{ row.message }}</template>
            <span
              v-else
              class="text-body-secondary"
              >{{ $t('services.intrusion_detection.adjustments.not_installed') }}</span
            >
          </BTd>
        </template>
      </ListTable>
      <Notice
        v-if="tooMany"
        variant="warning"
        class="mt-3 mb-0"
      >
        {{ $t('services.intrusion_detection.adjustments.too_many') }}
        <BLink :to="servicesPaths.idsPolicies">{{
          $t('services.intrusion_detection.adjustments.policies_link')
        }}</BLink>
      </Notice>
      <template #add>
        <AddButton :to="createPath(servicesPaths.idsAdjustments)">
          {{ $t('services.intrusion_detection.adjustments.add') }}
        </AddButton>
      </template>
    </TableContainer>
  </ServicePage>
</template>
