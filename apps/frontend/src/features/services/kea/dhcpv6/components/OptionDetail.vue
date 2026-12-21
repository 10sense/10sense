<script setup lang="ts">
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/record/AdvancedSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { servicesPaths } from '../../../paths'
import { optionModel } from '../models'
import { useKeaOptions6Store } from '../stores/options'

/** Drawer of a custom DHCP option (dialogOption6.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useKeaOptions6Store()

const form = useModelForm({
  schema: optionModel,
  editor,
  id: () => props.id,
  closeTo: servicesPaths.keaDhcpv6Options,
  idPrefix: 'kea6-option',
  textBase: 'services.kea.dhcpv6.options',
})

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, form.saved?.description ?? ''))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('services.kea.dhcpv6.options.title_one') : t('services.kea.dhcpv6.options.add')"
  >
    <FormCard>
      <AdvancedSwitch
        :id="form.id('advanced')"
        v-model="form.advanced"
      />
      <TextField v-bind="form.text('description')" />
    </FormCard>

    <FormCard :title="t('services.kea.dhcpv6.options.sections.match_dhcp_option')">
      <SelectField v-bind="form.select('match_code')" />
      <SelectField v-bind="form.select('match_encoding')" />
      <TextField v-bind="form.text('match_data')" />
    </FormCard>

    <FormCard :title="t('services.kea.dhcpv6.options.sections.set_dhcp_option')">
      <SelectField v-bind="form.select('code')" />
      <SelectField v-bind="form.select('encoding')" />
      <TextField v-bind="form.text('data')" />
      <CheckField
        v-if="form.revealed('force')"
        v-bind="form.check('force')"
      />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('services.kea.dhcpv6.options.remove.title')"
      :message="t('services.kea.dhcpv6.options.remove.message')"
      :label="t('services.kea.dhcpv6.options.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
