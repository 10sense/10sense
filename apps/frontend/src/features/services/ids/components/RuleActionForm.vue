<script setup lang="ts">
import { computed } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import type { RuleInfo } from '../stores/rules'
import { useIdsRulesStore } from '../stores/rules'

/**
 * A rule's state and action, as upstream's rule dialog and an alert's
 * "Configured action". Saved as a rule adjustment, which waits for an apply.
 * With `formId` the drawer's footer saves it; without, its own button does.
 * The drawer holds the edited values, to know of unsaved edits.
 */
const props = defineProps<{ rule: RuleInfo; idPrefix: string; formId?: string }>()
const emit = defineEmits<{ saved: [] }>()
const enabled = defineModel<boolean>('enabled', { required: true })
const action = defineModel<string>('action', { required: true })

const rules = useIdsRulesStore()

const changed = computed(
  () => enabled.value !== props.rule.enabled || action.value !== props.rule.action
)

async function save() {
  if (!changed.value) return emit('saved')
  if (await rules.save.run(props.rule.sid, enabled.value, action.value)) emit('saved')
}
</script>

<template>
  <form
    :id="formId"
    novalidate
    @submit.prevent="save"
  >
    <CheckField
      :id="`${idPrefix}-enabled`"
      v-model="enabled"
      :label="$t('services.intrusion_detection.rules.fields.enabled.label')"
    />
    <SelectField
      :id="`${idPrefix}-action`"
      v-model="action"
      :label="$t('services.intrusion_detection.rules.fields.action.label')"
      :help="$t('services.intrusion_detection.rules.fields.action.help')"
      :options="rule.actions"
    />
    <ActionError :action="rules.save" />
    <v-btn
      v-if="!formId"
      type="submit"
      color="primary"
      variant="flat"
      :disabled="!changed || rules.save.busy"
    >
      {{ $t('common.save') }}
    </v-btn>
  </form>
</template>
