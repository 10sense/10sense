<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import RecordForm from '@/features/app/components/record/RecordForm.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import InfoList from '../../components/common/InfoList.vue'
import { settingsPaths } from '../../paths'
import { tunableModel } from '../models'
import { isSystemDefault, typeOf, useTunablesStore } from '../stores/tunables'

/**
 * Drawer for one tunable. Without `id` it creates one. The firewall checks it
 * as it is edited.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const text = useFieldText('settings.hardware.tunables')
const { editor, removal } = useTunablesStore()

const form = useRecordForm({
  schema: tunableModel,
  editor,
  id: () => props.id,
  closeTo: settingsPaths.hardwareTunables,
  idPrefix: 'tunable',
  textBase: 'settings.hardware.tunables',
})

/** The name as saved, not as edited. */
const name = computed(() => form.saved?.tunable ?? '')
/** For the messages about removing it: as in the list when it has none. */
const shownName = computed(() => name.value || '–')
const systemDefault = computed(() => props.id !== undefined && isSystemDefault(props.id))
const title = computed(() =>
  props.id
    ? name.value || t('settings.hardware.tunables.title_one')
    : t('settings.hardware.tunables.add')
)

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, shownName.value))
}
</script>

<template>
  <RecordForm
    :form="form"
    :title="title"
  >
    <FormCard :title="text.section('tunable')">
      <InfoList
        v-if="id"
        :items="[
          [text.label('type'), text.option('type', typeOf(form.saved?.type ?? ''))],
          [text.label('default_value'), form.saved?.default_value ?? ''],
        ]"
      />
      <TextField v-bind="form.text('tunable')" />
      <TextField v-bind="form.text('value')" />
      <TextField v-bind="form.text('descr')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="$t('settings.hardware.tunables.remove.title', { name: shownName })"
      :message="$t('settings.hardware.tunables.remove.message')"
      :label="$t('settings.hardware.tunables.remove.label')"
      :disabled="systemDefault"
      @confirm="remove(id)"
    >
      <template v-if="systemDefault">{{
        $t('settings.hardware.tunables.system_default')
      }}</template>
    </RecordRemoval>
  </RecordForm>
</template>
