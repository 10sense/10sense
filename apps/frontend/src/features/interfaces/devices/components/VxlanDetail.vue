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
import { vxlanModel } from '../models'
import { useVxlanStore } from '../stores/vxlan'

/** Drawer of a VXLAN device (dialogVxlan.xml); adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { list, editor, removal } = useVxlanStore()

const form = useModelForm({
  schema: vxlanModel,
  editor,
  id: () => props.id,
  closeTo: interfacesPaths.vxlan,
  idPrefix: 'device-vxlan',
  textBase: 'interfaces.tunnels.vxlan',
})

/** The device as the list names it, else its description; upstream assigns it on save. */
const name = computed(
  () => list.rows.find((row) => row.id === props.id)?.device ?? form.saved?.deviceId ?? ''
)

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('interfaces.tunnels.vxlan.title_one') : t('interfaces.tunnels.vxlan.add')"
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
      <TextField v-bind="form.text('deviceId')" />
      <TextField
        v-bind="form.text('vxlanid')"
        inputmode="numeric"
      />
      <TextField v-bind="form.text('vxlanlocal')" />
      <TextField
        v-if="form.revealed('vxlanlocalport')"
        v-bind="form.text('vxlanlocalport')"
        inputmode="numeric"
      />
      <TextField v-bind="form.text('vxlanremote')" />
      <TextField
        v-if="form.revealed('vxlanremoteport')"
        v-bind="form.text('vxlanremoteport')"
        inputmode="numeric"
      />
      <TextField v-bind="form.text('vxlangroup')" />
      <SelectField v-bind="form.select('vxlandev')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('interfaces.tunnels.vxlan.remove.title')"
      :message="t('interfaces.tunnels.vxlan.remove.message')"
      :label="t('interfaces.tunnels.vxlan.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
