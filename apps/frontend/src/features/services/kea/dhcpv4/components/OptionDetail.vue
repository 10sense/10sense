<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../../paths'
import { optionModel } from '../models'
import { useKeaOptions4Store } from '../stores/options'

/** Drawer of a custom DHCP option (dialogOption4.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useKeaOptions4Store()

const form = useModelForm({
  schema: optionModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.keaDhcpv4Options,
  idPrefix: 'kea4-option',
  textBase: 'services.kea.dhcpv4.options',
  name: (saved) => saved.description,
  removal,
})
</script>

<template>
  <EditorDrawer v-bind="form.drawer">
    <SectionCard>
      <TextField v-bind="form.text('description')" />
    </SectionCard>

    <SectionCard :title="t('services.kea.dhcpv4.options.sections.match_dhcp_option')">
      <SelectField v-bind="form.select('match_code')" />
      <SelectField v-bind="form.select('match_encoding')" />
      <TextField v-bind="form.text('match_data')" />
    </SectionCard>

    <SectionCard :title="t('services.kea.dhcpv4.options.sections.set_dhcp_option')">
      <SelectField v-bind="form.select('code')" />
      <SelectField v-bind="form.select('encoding')" />
      <TextField v-bind="form.text('data')" />
      <CheckField v-bind="form.check('force')" />
    </SectionCard>

    <RecordRemoval
      v-if="id"
      v-bind="form.removal"
    />
  </EditorDrawer>
</template>
