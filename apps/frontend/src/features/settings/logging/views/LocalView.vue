<script setup lang="ts">
import { onMounted } from 'vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import SettingsForm from '@/features/app/components/SettingsForm.vue'
import TabPage from '@/features/app/components/TabPage.vue'
import { useSyslogServiceStore } from '../stores/service'
import { useSyslogSettingsStore } from '../stores/settings'

/** Logging on the firewall itself (upstream's local.xml). */
const { settings } = useSyslogSettingsStore()
const { reset } = useSyslogServiceStore()

onMounted(() => void settings.load())
</script>

<template>
  <TabPage
    :error="settings.loadError"
    :retry="settings.load"
  >
    <v-form-column class="default-form-width">
      <SettingsForm
        :form="settings"
        id-prefix="logging-local"
        text-base="settings.logging.local"
      >
        <template #default="{ bind }">
          <SettingsCard :title="$t('settings.logging.local.sections.local')">
            <template #notice>
              <ActionError :action="reset" />
            </template>
            <CheckField v-bind="bind.check('loglocal')" />
            <TextField
              v-bind="bind.text('maxpreserve')"
              inputmode="numeric"
            />
            <TextField
              v-bind="bind.text('maxfilesize')"
              inputmode="numeric"
            />
            <template #actions>
              <ConfirmingButton
                variant="outlined"
                size="small"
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
    </v-form-column>
  </TabPage>
</template>
