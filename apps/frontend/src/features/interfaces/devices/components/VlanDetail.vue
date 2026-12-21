<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/record/AdvancedSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { interfacesPaths } from '../../paths'
import { vlanModel } from '../models'
import { useVlanStore } from '../stores/vlan'

/** Drawer of a VLAN device (dialogVlan.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { list, editor, removal } = useVlanStore()

const form = useModelForm({
  schema: vlanModel,
  editor,
  id: () => props.id,
  closeTo: interfacesPaths.vlan,
  idPrefix: 'device-vlan',
  textBase: 'interfaces.devices.vlan',
})

/** The device as the list names it, else its description; upstream assigns it on save. */
const name = computed(
  () => list.rows.find((row) => row.id === props.id)?.device ?? form.saved?.descr ?? ''
)

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('interfaces.devices.vlan.title_one') : t('interfaces.devices.vlan.add')"
  >
    <FormCard>
      <AdvancedSwitch
        :id="form.id('advanced')"
        v-model="form.advanced"
      />
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <TextField v-bind="form.text('vlanif')" />
      <SelectField v-bind="form.select('if')" />
      <TextField
        v-bind="form.text('tag')"
        inputmode="numeric"
      />
      <SelectField v-bind="form.select('pcp')" />
      <SelectField
        v-if="form.revealed('proto')"
        v-bind="form.select('proto')"
      />
      <TextField v-bind="form.text('descr')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('interfaces.devices.vlan.remove.title')"
      :message="t('interfaces.devices.vlan.remove.message')"
      :label="t('interfaces.devices.vlan.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
