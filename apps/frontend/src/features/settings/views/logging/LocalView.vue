<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import SettingsPage from '../../components/SettingsPage.vue'
import { useSyslogServiceStore } from '../../stores/logging/service'
import { useSyslogSettingsStore } from '../../stores/logging/settings'

/** Logging on the firewall itself (upstream's local.xml). */
const { settings } = useSyslogSettingsStore()
const { reset } = useSyslogServiceStore()
const text = useFieldText('settings.logging.local')

onMounted(() => void settings.load())
</script>

<template>
  <SettingsPage
    page="logging"
    :error="settings.loadError"
    :retry="settings.load"
  >
    <SettingsForm
      :form="settings"
      id-prefix="logging-local"
      :field-label="text.label"
    >
      <template #default="{ form, errors }">
        <SettingsCard :title="$t('settings.logging.local.sections.local')">
          <template #notice>
            <ActionError :action="reset" />
          </template>
          <CheckField
            id="logging-local-loglocal"
            v-model="form.loglocal"
            :label="text.label('loglocal')"
            :help="text.help('loglocal')"
            :error="errors.loglocal"
          />
          <TextField
            id="logging-local-maxpreserve"
            v-model="form.maxpreserve"
            inputmode="numeric"
            :label="text.label('maxpreserve')"
            :help="text.help('maxpreserve')"
            :error="errors.maxpreserve"
          />
          <TextField
            id="logging-local-maxfilesize"
            v-model="form.maxfilesize"
            inputmode="numeric"
            :label="text.label('maxfilesize')"
            :help="text.help('maxfilesize')"
            :error="errors.maxfilesize"
          />
          <template #actions>
            <ConfirmingButton
              variant="outline-secondary"
              size="sm"
              :title="$t('settings.logging.local.reset.title')"
              :message="$t('settings.logging.local.reset.message')"
              :confirm-label="$t('settings.logging.local.reset.proceed')"
              :loading="reset.busy"
              @confirm="reset.run()"
            >
              {{ $t('settings.logging.local.reset.label') }}
            </ConfirmingButton>
          </template>
        </SettingsCard>
      </template>
    </SettingsForm>
  </SettingsPage>
</template>
