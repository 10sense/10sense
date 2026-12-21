<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { settingsPaths } from '../../paths'
import { destinationModel } from '../models'
import { destinationLabel, useSyslogDestinationsStore } from '../stores/destinations'

/**
 * Drawer for one remote destination (upstream's dialogDestination.xml). Without
 * `id` it creates one. The firewall checks it as it is edited, among them that
 * the address is of the transport's IP version and that TLS has a certificate.
 *
 * Upstream shows the certificate for the TLS transports only; the approved mock
 * always shows it.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useSyslogDestinationsStore()

const form = useModelForm({
  schema: destinationModel,
  editor,
  id: () => props.id,
  closeTo: settingsPaths.loggingRemote,
  idPrefix: 'destination',
  textBase: 'settings.logging.remote',
  // The address must be of the transport's IP version, and TLS needs a certificate.
  dependsOn: {
    transport: ['hostname', 'certificate'],
    hostname: ['transport'],
    certificate: ['transport'],
  },
})

/** The name as saved, not as edited. */
const name = computed(() =>
  form.saved
    ? destinationLabel({ description: form.saved.description, hostname: form.saved.hostname })
    : ''
)
const title = computed(() =>
  props.id ? name.value || t('settings.logging.remote.title_one') : t('settings.logging.remote.add')
)

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="title"
  >
    <FormCard :title="$t('settings.logging.remote.sections.destination')">
      <CheckField v-bind="form.check('enabled')" />
      <SelectField v-bind="form.select('transport')" />
      <TextField v-bind="form.text('hostname')" />
      <TextField
        v-bind="form.text('port')"
        inputmode="numeric"
      />
      <SelectField v-bind="form.select('certificate')" />
      <CheckField v-bind="form.check('rfc5424')" />
      <!-- Not in every release of the firewall. -->
      <CheckField
        v-if="form.applies('suppress')"
        v-bind="form.check('suppress')"
      />
      <TextField v-bind="form.text('description')" />
    </FormCard>

    <FormCard :title="$t('settings.logging.remote.sections.what_to_send')">
      <MultiSelectField v-bind="form.multi('program')" />
      <MultiSelectField v-bind="form.multi('level')" />
      <MultiSelectField v-bind="form.multi('facility')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="$t('settings.logging.remote.remove.title', { name })"
      :message="$t('settings.logging.remote.remove.message')"
      :label="$t('settings.logging.remote.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
