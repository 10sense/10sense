<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useModelForm } from '@/features/app/composables/useModelForm'
import InfoList from '../../components/InfoList.vue'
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

const form = useModelForm({
  schema: tunableModel,
  editor,
  id: () => props.id,
  closeTo: settingsPaths.hardwareTunables,
  idPrefix: 'tunable',
  textBase: 'settings.hardware.tunables',
  // As in the list when it has none.
  name: (saved) => saved.tunable || '–',
  removal,
})

const systemDefault = computed(() => props.id !== undefined && isSystemDefault(props.id))
const title = computed(() =>
  props.id
    ? form.saved?.tunable || t('settings.hardware.tunables.title_one')
    : t('settings.hardware.tunables.add')
)
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="title"
  >
    <SectionCard :title="text.section('tunable')">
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
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
      :disabled="systemDefault"
    >
      <template v-if="systemDefault">{{
        $t('settings.hardware.tunables.system_default')
      }}</template>
    </RecordRemoval>
  </EditorDrawer>
</template>
