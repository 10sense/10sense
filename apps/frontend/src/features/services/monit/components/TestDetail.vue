<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../paths'
import { testModel } from '../models'
import { useMonitTestsStore } from '../stores/tests'

/** Drawer of a test (tests.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useMonitTestsStore()

const form = useModelForm({
  schema: testModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.monitTests,
  idPrefix: 'monit-test',
  textBase: 'services.monit.tests',
  // The program to execute applies to the Execute action only.
  applies: { path: (draft) => draft.action === 'exec' },
})

/** The test as loaded or last saved, by its name. */
const name = computed(() => form.saved?.name ?? '')

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('services.monit.tests.title_one') : t('services.monit.tests.add')"
  >
    <FormCard>
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <TextField v-bind="form.text('name')" />
      <TextField v-bind="form.text('condition')" />
      <SelectField v-bind="form.select('action')" />
      <TextField
        v-if="form.applies('path')"
        v-bind="form.text('path')"
      />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.monit.tests.remove.title')"
      :message="t('services.monit.tests.remove.message')"
      :label="t('services.monit.tests.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
