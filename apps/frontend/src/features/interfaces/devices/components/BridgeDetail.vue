<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import InterfacesField from '@/features/app/components/form/InterfacesField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedFields from '@/features/app/components/form/AdvancedFields.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { interfacesPaths } from '../../paths'
import { bridgeModel } from '../models'
import { useBridgeStore } from '../stores/bridge'

/** Drawer of a bridge (dialogBridge.xml), under the form's headers; adds one without `id`. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { list, editor, removal } = useBridgeStore()

const form = useModelForm({
  schema: bridgeModel,
  editor,
  id: () => props.id,
  closeTo: interfacesPaths.bridge,
  idPrefix: 'device-bridge',
  textBase: 'interfaces.devices.bridge',
  defaults: true,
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
    :title="id ? t('interfaces.devices.bridge.title_one') : t('interfaces.devices.bridge.add')"
  >
    <FormCard>
      <RecordHeading
        v-if="id && name"
        :name="name"
      />
      <InterfacesField v-bind="form.interfaces('members')" />
      <TextField v-bind="form.text('descr')" />
      <CheckField v-bind="form.check('linklocal')" />
      <AdvancedFields
        v-bind="form.panel('enablestp', 'proto', 'stp', 'maxage', 'fwdelay', 'holdcnt')"
        :title="t('interfaces.devices.bridge.sections.stp')"
      >
        <CheckField
          v-if="form.applies('enablestp')"
          v-bind="form.check('enablestp')"
        />
        <SelectField
          v-if="form.applies('proto')"
          v-bind="form.select('proto')"
        />
        <InterfacesField
          v-if="form.applies('stp')"
          v-bind="form.interfaces('stp')"
        />
        <TextField
          v-if="form.applies('maxage')"
          v-bind="form.text('maxage')"
          inputmode="numeric"
        />
        <TextField
          v-if="form.applies('fwdelay')"
          v-bind="form.text('fwdelay')"
          inputmode="numeric"
        />
        <TextField
          v-if="form.applies('holdcnt')"
          v-bind="form.text('holdcnt')"
          inputmode="numeric"
        />
      </AdvancedFields>
      <AdvancedFields
        v-bind="
          form.panel(
            'maxaddr',
            'timeout',
            'span',
            'edge',
            'autoedge',
            'ptp',
            'autoptp',
            'static',
            'private'
          )
        "
        :title="t('interfaces.devices.bridge.sections.advanced')"
      >
        <TextField
          v-if="form.applies('maxaddr')"
          v-bind="form.text('maxaddr')"
          inputmode="numeric"
        />
        <TextField
          v-if="form.applies('timeout')"
          v-bind="form.text('timeout')"
          inputmode="numeric"
        />
        <SelectField
          v-if="form.applies('span')"
          v-bind="form.select('span')"
        />
        <InterfacesField
          v-if="form.applies('edge')"
          v-bind="form.interfaces('edge')"
        />
        <InterfacesField
          v-if="form.applies('autoedge')"
          v-bind="form.interfaces('autoedge')"
        />
        <InterfacesField
          v-if="form.applies('ptp')"
          v-bind="form.interfaces('ptp')"
        />
        <InterfacesField
          v-if="form.applies('autoptp')"
          v-bind="form.interfaces('autoptp')"
        />
        <InterfacesField
          v-if="form.applies('static')"
          v-bind="form.interfaces('static')"
        />
        <InterfacesField
          v-if="form.applies('private')"
          v-bind="form.interfaces('private')"
        />
      </AdvancedFields>
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('interfaces.devices.bridge.remove.title')"
      :message="t('interfaces.devices.bridge.remove.message')"
      :label="t('interfaces.devices.bridge.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
