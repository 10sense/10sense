<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { adjustmentModel } from '../models'
import { useIdsAdjustmentsStore } from '../stores/adjustments'

/** Drawer of a rule adjustment (dialogPolicyRule.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useIdsAdjustmentsStore()

const form = useModelForm({
  schema: adjustmentModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.idsAdjustments,
  idPrefix: 'ids-adjustment',
  textBase: 'services.intrusion_detection.adjustments',
})

/** The adjustment as loaded or last saved, by the sid of its rule. */
const name = computed(() => form.saved?.sid ?? '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="
      id
        ? t('services.intrusion_detection.adjustments.title_one')
        : t('services.intrusion_detection.adjustments.add')
    "
  >
    <FormCard>
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <CheckField v-bind="form.check('enabled')" />
      <TextField
        v-bind="form.text('sid')"
        inputmode="numeric"
      />
      <SelectField v-bind="form.select('action')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.intrusion_detection.adjustments.remove.title')"
      :message="t('services.intrusion_detection.adjustments.remove.message')"
      :label="t('services.intrusion_detection.adjustments.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
