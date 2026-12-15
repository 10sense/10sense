<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import DetailForm from '@/features/app/components/DetailForm.vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useRecordDrawer } from '@/features/app/composables/useRecordDrawer'
import RemoveButton from '@/features/app/components/RemoveButton.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { settingsPaths } from '../../paths'
import { destinationLabel, useSyslogDestinationsStore } from '../../stores/logging/destinations'

/**
 * Drawer for one remote destination (upstream's dialogDestination.xml). Without
 * `id` it creates one.
 *
 * Upstream shows the certificate for the TLS transports only; the approved mock
 * always shows it.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const text = useFieldText('settings.logging.remote')
const { editor, removal } = useSyslogDestinationsStore()
const { draft, errors, save, closeAfter } = useRecordDrawer({
  editor,
  id: () => props.id,
  closeTo: settingsPaths.loggingRemote,
  // The address must be of the transport's IP version, and TLS needs a certificate.
  dependsOn: {
    transport: ['hostname', 'certificate'],
    hostname: ['transport'],
    certificate: ['transport'],
  },
})

/** The name as saved, not as edited. */
const name = computed(() => (editor.detail ? destinationLabel(editor.detail.form) : ''))
const title = computed(() =>
  props.id ? name.value || t('settings.logging.remote.title_one') : t('settings.logging.remote.add')
)

function remove(id: string) {
  void closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <DetailForm
    v-slot="{ detail }"
    :title="title"
    :close-to="settingsPaths.loggingRemote"
    form-id="destination-form"
    :editor="editor"
    @submit="save"
  >
    <!-- draft is null for a moment after the record has loaded. -->
    <template v-if="draft">
      <SettingsCard :title="$t('settings.logging.remote.sections.destination')">
        <CheckField
          id="destination-enabled"
          v-model="draft.enabled"
          :label="text.label('enabled')"
          :help="text.help('enabled')"
          :error="errors.enabled"
        />
        <SelectField
          id="destination-transport"
          v-model="draft.transport"
          :label="text.label('transport')"
          :help="text.help('transport')"
          :options="detail.options.transport"
          :error="errors.transport"
        />
        <TextField
          id="destination-hostname"
          v-model="draft.hostname"
          :label="text.label('hostname')"
          :error="errors.hostname"
        />
        <TextField
          id="destination-port"
          v-model="draft.port"
          inputmode="numeric"
          :label="text.label('port')"
          :error="errors.port"
        />
        <SelectField
          id="destination-certificate"
          v-model="draft.certificate"
          :label="text.label('certificate')"
          :help="text.help('certificate')"
          :options="detail.options.certificate"
          :error="errors.certificate"
        />
        <CheckField
          id="destination-rfc5424"
          v-model="draft.rfc5424"
          :label="text.label('rfc5424')"
          :help="text.help('rfc5424')"
          :error="errors.rfc5424"
        />
        <CheckField
          v-if="draft.suppress !== undefined"
          id="destination-suppress"
          v-model="draft.suppress"
          :label="text.label('suppress')"
          :help="text.help('suppress')"
          :error="errors.suppress"
        />
        <TextField
          id="destination-description"
          v-model="draft.description"
          :label="text.label('description')"
          :help="text.help('description')"
          :error="errors.description"
        />
      </SettingsCard>

      <SettingsCard :title="$t('settings.logging.remote.sections.what_to_send')">
        <MultiSelectField
          id="destination-program"
          v-model="draft.program"
          :label="text.label('program')"
          :help="text.help('program')"
          :options="detail.options.program"
          :error="errors.program"
        />
        <MultiSelectField
          id="destination-level"
          v-model="draft.level"
          :label="text.label('level')"
          :help="text.help('level')"
          :options="detail.options.level"
          :error="errors.level"
        />
        <MultiSelectField
          id="destination-facility"
          v-model="draft.facility"
          :label="text.label('facility')"
          :help="text.help('facility')"
          :options="detail.options.facility"
          :error="errors.facility"
        />
      </SettingsCard>

      <SettingsCard
        v-if="id"
        :title="$t('settings.logging.remote.sections.remove')"
      >
        <template #notice>
          <ActionError :action="removal" />
        </template>
        <template #actions>
          <RemoveButton
            :title="$t('settings.logging.remote.remove.title', { name })"
            :message="$t('settings.logging.remote.remove.message')"
            :label="$t('settings.logging.remote.remove.label')"
            @confirm="remove(id)"
          />
        </template>
      </SettingsCard>
    </template>
  </DetailForm>
</template>
