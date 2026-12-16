<script setup lang="ts">
import { onMounted } from 'vue'
import { BFormFile, BFormInvalidFeedback } from 'bootstrap-vue-next'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import LoadErrorAlert from '@/features/app/components/LoadErrorAlert.vue'
import { useMessage } from '@/lib/useMessage'
import ActionError from '@/features/app/components/ActionError.vue'
import Notice from '@/features/app/components/Notice.vue'
import StaticAction from '../common/StaticAction.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { useRestoreStore } from '../../stores/backup/restore'

/**
 * The "Restore" card, with the fields of the legacy diag_backup.php. It is
 * served by the os-10sense plugin; without it the card is disabled.
 *
 * Unlike upstream it asks before it restores, and warns about partial restores
 * on the page instead of in a dialog.
 */
const { render } = useMessage()
const store = useRestoreStore()
onMounted(() => void store.load())
</script>

<template>
  <SettingsCard
    v-if="store.missing"
    :title="$t('settings.backup.backups.sections.restore')"
    :description="$t('settings.backup.backups.restore.description')"
    disabled
  >
    <template #actions>
      <StaticAction>{{ $t('settings.backup.backups.restore.label') }}</StaticAction>
    </template>
  </SettingsCard>
  <SettingsCard
    v-else
    :title="$t('settings.backup.backups.sections.restore')"
    :description="$t('settings.backup.backups.restore.description')"
  >
    <template #notice>
      <LoadErrorAlert
        v-if="store.loadError"
        :message="render(store.loadError)"
        @retry="store.load"
      />
    </template>

    <MultiSelectField
      id="restore-areas"
      v-model="store.areas"
      :label="$t('settings.backup.backups.restore.fields.areas.label')"
      :options="store.areaOptions"
      :error="store.validations.areas"
    />
    <Notice
      v-if="store.areas.length > 0"
      variant="warning"
    >
      {{ $t('settings.backup.backups.restore.partial_warning') }}
    </Notice>
    <p
      v-else
      class="text-body-small text-medium-emphasis"
    >
      {{ $t('settings.backup.backups.restore.all_areas') }}
    </p>

    <div class="mb-3">
      <label
        for="restore-file"
        class="text-body-medium font-weight-medium d-block mb-1"
        >{{ $t('settings.backup.backups.restore.fields.file.label') }}</label
      >
      <BFormFile
        id="restore-file"
        v-model="store.file"
        plain
        accept=".xml"
        :state="store.validations.content ? false : null"
        :aria-describedby="store.validations.content ? 'restore-file-error' : undefined"
      />
      <BFormInvalidFeedback
        v-if="store.validations.content"
        id="restore-file-error"
        force-show
      >
        {{ store.validations.content }}
      </BFormInvalidFeedback>
    </div>

    <CheckField
      id="restore-reboot"
      v-model="store.reboot"
      :label="$t('settings.backup.backups.restore.fields.reboot.label')"
    />
    <CheckField
      id="restore-keep-console"
      v-model="store.keepConsole"
      :label="$t('settings.backup.backups.restore.fields.keep_console.label')"
    />
    <CheckField
      id="restore-flush-history"
      v-model="store.flushHistory"
      :label="$t('settings.backup.backups.restore.fields.flush_history.label')"
    />
    <CheckField
      id="restore-encrypted"
      v-model="store.encrypted"
      :label="$t('settings.backup.backups.restore.fields.encrypted.label')"
    />
    <!-- Also shown when the firewall says that the file is encrypted. -->
    <TextField
      v-if="store.encrypted || store.validations.password"
      id="restore-password"
      v-model="store.password"
      type="password"
      :label="$t('settings.backup.backups.restore.fields.password.label')"
      :error="store.validations.password"
    />

    <ActionError :action="store.restore" />
    <div role="status">
      <Notice
        v-if="store.outcome"
        :variant="store.outcome.finished && !store.outcome.interfaceMismatch ? 'info' : 'warning'"
      >
        {{
          store.outcome.partial
            ? $t('settings.backup.backups.restore.result.area_restored')
            : $t('settings.backup.backups.restore.result.restored')
        }}
        <template v-if="!store.outcome.finished">
          {{ $t('settings.backup.backups.restore.result.unfinished') }}
        </template>
        <template v-if="store.outcome.interfaceMismatch">
          {{ $t('settings.backup.backups.restore.result.interface_mismatch') }}
        </template>
        <template v-if="store.outcome.rebootPostponed">
          {{ $t('settings.backup.backups.restore.result.reboot_postponed') }}
        </template>
        <template v-if="store.outcome.rebooting">
          {{ $t('settings.backup.backups.restore.result.rebooting') }}
        </template>
      </Notice>
    </div>

    <template #actions>
      <ConfirmingButton
        color="primary"
        variant="flat"
        :title="$t('settings.backup.backups.restore.confirm.title')"
        :message="
          store.reboot
            ? $t('settings.backup.backups.restore.confirm.message_reboot')
            : $t('settings.backup.backups.restore.confirm.message')
        "
        :confirm-label="$t('settings.backup.backups.restore.confirm.proceed')"
        :loading="store.restore.busy"
        :disabled="!store.file"
        @confirm="store.restore.run()"
      >
        {{ $t('settings.backup.backups.restore.submit') }}
      </ConfirmingButton>
    </template>
  </SettingsCard>
</template>
