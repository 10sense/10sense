<script setup lang="ts">
import { watch } from 'vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import { useCloseAfter } from '@/features/app/composables/useCloseAfter'
import DrawerFooter from '@/features/settings/components/common/DrawerFooter.vue'
import StateNotice from '@/features/settings/components/common/StateNotice.vue'
import { useMessage } from '@/lib/useMessage'
import { servicesPaths } from '../../paths'
import { useIdsRulesStore } from '../stores/rules'
import RuleFacts from './RuleFacts.vue'
import RuleActionForm from './RuleActionForm.vue'

/** An installed rule (dialogRule.xml): what it detects, and its state and action. */
const props = defineProps<{ id: string }>()
const rules = useIdsRulesStore()
const closeAfter = useCloseAfter(servicesPaths.idsRules)
const { render } = useMessage()

watch(
  () => props.id,
  (sid) => {
    rules.save.clear()
    void rules.info.load(sid)
  },
  { immediate: true }
)

function saved() {
  void closeAfter(async () => true)
}
</script>

<template>
  <DetailDrawer
    :loading="rules.info.loading && rules.info.data?.sid !== id"
    :title="$t('services.intrusion_detection.rules.title_one')"
    :close-to="servicesPaths.idsRules"
  >
    <div role="alert">
      <LoadErrorAlert
        v-if="rules.info.error"
        :message="render(rules.info.error)"
        @retry="rules.info.load(id)"
      />
    </div>
    <template v-if="!rules.info.error && rules.info.data && rules.info.data.sid === id">
      <RuleFacts :rule="rules.info.data" />
      <section class="card card-body mb-3">
        <RuleActionForm
          :rule="rules.info.data"
          id-prefix="ids-rule"
          form-id="ids-rule-form"
          @saved="saved"
        />
      </section>
    </template>
    <StateNotice
      v-else-if="!rules.info.error && !rules.info.loading"
      state="empty"
      :message="$t('services.intrusion_detection.rules.gone')"
    />
    <template #footer="{ close }">
      <DrawerFooter
        :form-id="rules.info.data?.sid === id ? 'ids-rule-form' : undefined"
        :saving="rules.save.busy"
        @close="close"
      />
    </template>
  </DetailDrawer>
</template>
