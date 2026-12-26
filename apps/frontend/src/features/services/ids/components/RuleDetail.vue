<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import RouteDrawer from '@/features/app/components/RouteDrawer.vue'
import { useCloseAfter } from '@/features/app/composables/useCloseAfter'
import { useFormChecks } from '@/features/app/composables/useFormChecks'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import DeniedNotice from '@/features/app/components/DeniedNotice.vue'
import StateNotice from '@/features/app/components/StateNotice.vue'
import { servicesPaths } from '../../paths'
import { useIdsRulesStore, type RuleInfo } from '../stores/rules'
import RuleFacts from './RuleFacts.vue'
import RuleActionForm from './RuleActionForm.vue'
import { useLoadFailure } from '@/features/app/composables/useLoadFailure'

/** An installed rule (dialogRule.xml): what it detects, and its state and action. */
const props = defineProps<{ id: string }>()
const rules = useIdsRulesStore()
const closeAfter = useCloseAfter(servicesPaths.idsRules)

watch(
  () => props.id,
  (sid) => void rules.info.load(sid),
  { immediate: true }
)

const rule = computed(() =>
  !rules.info.error && rules.info.data?.sid === props.id ? rules.info.data : null
)
/** The rule's state and action as edited; what the firewall has replaces them on each load. */
const draft = ref<Pick<RuleInfo, 'enabled' | 'action'> | null>(null)
watch(
  rule,
  (loaded) => (draft.value = loaded && { enabled: loaded.enabled, action: loaded.action }),
  { immediate: true }
)
// Provides `dirty` to the drawer.
const { dirty } = useFormChecks({
  values: draft,
  saved: rule,
  validator: null,
  verify: () => undefined,
  validations: ref({}),
})

function saved() {
  void closeAfter(async () => true)
}

useLoadFailure(
  () => rules.info.error,
  () => rules.info.load(props.id)
)
</script>

<template>
  <RouteDrawer
    :loading="rules.info.loading && rules.info.data?.sid !== id"
    :title="$t('services.intrusion_detection.rules.title_one')"
    :close-to="servicesPaths.idsRules"
    :saving="rules.save.busy"
  >
    <DeniedNotice
      v-if="rules.info.denied"
      :error="rules.info.error"
    />
    <template v-else-if="rule && draft">
      <RuleFacts :rule="rule" />
      <section class="border rounded pa-4 mb-3">
        <RuleActionForm
          v-model:enabled="draft.enabled"
          v-model:action="draft.action"
          :rule="rule"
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
    <template #footer="{ cancel }">
      <DrawerFooter
        :form-id="rules.info.data?.sid === id ? 'ids-rule-form' : undefined"
        :saving="rules.save.busy"
        :clean="!dirty"
        @close="cancel"
      />
    </template>
  </RouteDrawer>
</template>
