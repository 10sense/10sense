<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import InterfacesField from '@/features/app/components/form/InterfacesField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import FormGroup from '@/features/app/components/record/FormGroup.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { interfacesPaths } from '../../paths'
import { captureModel } from '../models'
import { usePacketCaptureStore } from '../stores/packetCapture'

/**
 * A new capture job (packetcapture.xml): Save stores it and starts it. Jobs
 * cannot be changed once stored, as upstream has no command for it.
 */
const { t } = useTranslation()
const { editor } = usePacketCaptureStore()

const form = useModelForm({
  schema: captureModel,
  editor,
  id: () => undefined,
  closeTo: interfacesPaths.packetCapture,
  idPrefix: 'capture',
  textBase: 'interfaces.packet_capture',
})

const devices = computed(() => form.options('settings.interface').map((o) => o.value))
const allChosen = computed(
  () =>
    devices.value.length > 0 && devices.value.length === form.draft?.['settings.interface'].length
)
/** Upstream's (de)select all. */
const chooseAll = () => form.set('settings.interface', allChosen.value ? [] : devices.value)
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="t('interfaces.packet_capture.add')"
    :submit-label="t('interfaces.packet_capture.start')"
    :busy-label="t('interfaces.packet_capture.starting')"
  >
    <FormCard>
      <InterfacesField v-bind="form.interfaces('settings.interface')" />
      <v-btn
        v-if="devices.length > 0"
        variant="text"
        size="small"
        class="mt-n3 mb-3"
        @click="chooseAll"
      >
        {{
          allChosen
            ? t('interfaces.packet_capture.choose_none')
            : t('interfaces.packet_capture.choose_all')
        }}
      </v-btn>
      <CheckField v-bind="form.check('settings.promiscuous')" />
      <!-- Before the groups, which would take it under their heading. -->
      <TextField v-bind="form.text('settings.description')" />
      <FormGroup :title="t('interfaces.packet_capture.sections.filter')">
        <SelectField v-bind="form.select('settings.fam')" />
        <SelectField v-bind="form.select('settings.protocol')" />
        <CheckField v-bind="form.check('settings.protocol_not')" />
        <TextField v-bind="form.text('settings.host')" />
        <TextField
          v-bind="form.text('settings.port')"
          inputmode="numeric"
        />
        <CheckField v-bind="form.check('settings.port_not')" />
      </FormGroup>
      <FormGroup :title="t('interfaces.packet_capture.sections.limits')">
        <TextField
          v-bind="form.text('settings.snaplen')"
          inputmode="numeric"
        />
        <TextField
          v-bind="form.text('settings.count')"
          inputmode="numeric"
        />
      </FormGroup>
    </FormCard>
  </EditorDrawer>
</template>
