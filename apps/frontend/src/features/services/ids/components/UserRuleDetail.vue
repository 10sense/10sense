<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { userRuleModel } from '../models'
import { useIdsUserRulesStore } from '../stores/userRules'

/** Drawer of a user defined rule (dialogUserDefined.xml); adds one without `id`.
 * Its description names it, so the card has no heading. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useIdsUserRulesStore()

const form = useModelForm({
  schema: userRuleModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.idsUserRules,
  idPrefix: 'ids-user-rule',
  textBase: 'services.intrusion_detection.user_rules',
})

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, form.saved?.description ?? ''))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="
      id
        ? t('services.intrusion_detection.user_rules.title_one')
        : t('services.intrusion_detection.user_rules.add')
    "
  >
    <FormCard>
      <CheckField v-bind="form.check('enabled')" />
      <TextField v-bind="form.text('description')" />
      <TextField v-bind="form.text('source')" />
      <TextField v-bind="form.text('destination')" />
      <TextField v-bind="form.text('fingerprint')" />
      <SelectField v-bind="form.select('action')" />
      <CheckField v-bind="form.check('bypass')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.intrusion_detection.user_rules.remove.title')"
      :message="t('services.intrusion_detection.user_rules.remove.message')"
      :label="t('services.intrusion_detection.user_rules.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
