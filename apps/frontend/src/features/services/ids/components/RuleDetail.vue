<script setup lang="ts">
import { watch } from 'vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import { useCloseAfter } from '@/features/app/composables/useCloseAfter'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import { servicesPaths } from '../../paths'
import { useIdsRulesStore } from '../stores/rules'
import RuleFacts from './RuleFacts.vue'
import RuleActionForm from './RuleActionForm.vue'
import { useLoadFailure } from '@/features/app/composables/useLoadFailure'

/** An installed rule (dialogRule.xml): what it detects, and its state and action. */
const props = defineProps<{ id: string }>()
const rules = useIdsRulesStore()
const closeAfter = useCloseAfter(servicesPaths.idsRules)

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

useLoadFailure(
  () => rules.info.error,
  () => rules.info.load(props.id)
)
</script>

<template>
  <DetailDrawer
    :loading="rules.info.loading && rules.info.data?.sid !== id"
    :title="$t('services.intrusion_detection.rules.title_one')"
    :close-to="servicesPaths.idsRules"
  >
    <template v-if="!rules.info.error && rules.info.data && rules.info.data.sid === id">
      <RuleFacts :rule="rules.info.data" />
      <section class="border rounded pa-4 mb-3">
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
