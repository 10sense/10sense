<script setup lang="ts">
import { computed, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import DetailDrawer from '@/features/app/components/DetailDrawer.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import { useCloseAfter } from '@/features/app/composables/useCloseAfter'
import { formatBytes } from '@/lib/format'
import { useMessage } from '@/lib/useMessage'
import RemoveButton from '@/features/app/components/RemoveButton.vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import DownloadButton from '../../components/DownloadButton.vue'
import { msg } from '@shared/i18n/message'
import ActionError from '@/features/app/components/ActionError.vue'
import DrawerFooter from '@/features/app/components/DrawerFooter.vue'
import InfoList from '../../components/InfoList.vue'
import Notice from '@/features/app/components/Notice.vue'
import OutputBlock from '../../components/OutputBlock.vue'
import { useLoadFailure } from '@/features/app/composables/useLoadFailure'
import StateNotice from '@/features/app/components/StateNotice.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { settingsPaths } from '../../paths'
import { useBackupHistoryStore } from '../stores/history'
import { useBackupDiff } from './useBackupDiff'

/** Drawer for one backup; `id` is its file name. Nothing in it can be edited. */
const props = defineProps<{ id: string }>()

const { t } = useTranslation()
const { render } = useMessage()
const store = useBackupHistoryStore()
const { list, download, reversion, removal } = store
const closeAfter = useCloseAfter(settingsPaths.backupHistory)

/** The list is newest first. */
const index = computed(() => list.rows.findIndex(({ id }) => id === props.id))
const backup = computed(() => list.rows[index.value])
const isNewest = computed(() => index.value === 0)

const isPending = computed(() => list.loading || (!store.isLoaded && !list.error))
const state = computed(() => {
  if (backup.value) return undefined
  if (isPending.value) return { state: 'loading' as const }
  // The page behind says that the list did not load.
  if (list.error) return undefined
  return { state: 'empty' as const, message: render(msg('settings.common.drawer.not_found')) }
})

/**
 * What it is compared with: the next older backup, unless the user chose another
 * for this backup. The oldest one has nothing to compare with.
 */
const chosen = ref<{ for: string; id: string }>()
const compareWith = computed({
  get(): string | undefined {
    const { value } = chosen
    if (value?.for === props.id && list.rows.some(({ id }) => id === value.id)) return value.id
    return list.rows[index.value + 1]?.id
  },
  set(id) {
    if (id) chosen.value = { for: props.id, id }
  },
})
const others = computed(() =>
  list.rows
    .filter(({ id }) => id !== props.id)
    .map(({ id, time }) => ({
      value: id,
      label: t('settings.backup.history.date_seconds', { time }),
    }))
)

// Always from the older to the newer of the two, so that "added" is true whichever
// is open. Not while the backup is unknown: its file would be asked for.
const pair = computed(() => {
  const other = backup.value && compareWith.value
  if (!other) return { newer: '', older: undefined }
  const isOtherNewer = list.rows.findIndex(({ id }) => id === other) < index.value
  return isOtherNewer ? { newer: other, older: props.id } : { newer: props.id, older: other }
})
const diff = useBackupDiff(
  () => pair.value.newer,
  () => pair.value.older
)
useLoadFailure(
  () => diff.state.error,
  () => diff.retry()
)

const diffLineClass = (line: string) =>
  line.startsWith('@@')
    ? 'text-info'
    : line.startsWith('+') && !line.startsWith('+++ ')
      ? 'diff-added'
      : line.startsWith('-') && !line.startsWith('--- ')
        ? 'diff-removed'
        : undefined

const info = computed((): [label: string, value: string][] =>
  backup.value
    ? [
        [
          t('settings.backup.history.fields.date.label'),
          t('settings.backup.history.date', { time: backup.value.time }),
        ],
        [t('settings.backup.history.fields.user.label'), backup.value.user],
        [t('settings.backup.history.fields.change.label'), backup.value.change],
        [t('settings.backup.history.fields.size.label'), formatBytes(backup.value.size)],
        [t('settings.backup.history.fields.file.label'), backup.value.id],
        ...(isNewest.value
          ? ([
              [
                t('settings.backup.history.fields.in_use.label'),
                t('settings.backup.history.in_use'),
              ],
            ] as [string, string][])
          : []),
      ]
    : []
)

const title = computed(() =>
  backup.value
    ? t('settings.backup.history.date', { time: backup.value.time })
    : t('settings.backup.history.title_one')
)
</script>

<template>
  <DetailDrawer
    :title="title"
    :close-to="settingsPaths.backupHistory"
  >
    <StateNotice v-bind="state" />
    <template v-if="backup">
      <SettingsCard :title="$t('settings.backup.history.sections.backup')">
        <template #info>
          <InfoList :items="info" />
        </template>
      </SettingsCard>

      <SettingsCard
        :title="$t('settings.backup.history.sections.changes')"
        :description="compareWith ? $t('settings.backup.history.changes.description') : undefined"
      >
        <template
          v-if="!compareWith"
          #notice
        >
          <Notice variant="secondary">{{ $t('settings.backup.history.changes.oldest') }}</Notice>
        </template>
        <template
          v-if="compareWith"
          #default
        >
          <SelectField
            id="backup-compare"
            v-model="compareWith"
            :label="$t('settings.backup.history.fields.compare.label')"
            :options="others"
          />
          <!-- Kept mounted: its live region announces "Loading…". -->
          <StateNotice
            v-bind="
              diff.state.loading
                ? { state: 'loading' }
                : diff.state.lines?.length === 0
                  ? { state: 'empty', message: $t('settings.backup.history.changes.empty') }
                  : {}
            "
          />
          <template v-if="diff.state.lines?.length">
            <p class="text-body-small text-medium-emphasis mb-2">
              {{ $t('settings.backup.history.changes.legend') }}
            </p>
            <OutputBlock
              :label="$t('settings.backup.history.changes.label')"
              :text="diff.text.value"
              :line-class="diffLineClass"
            />
          </template>
        </template>
      </SettingsCard>

      <SettingsCard :title="$t('settings.backup.history.sections.download')">
        <template #notice>
          <ActionError :action="download" />
        </template>
        <template #actions>
          <DownloadButton
            :loading="download.busy"
            @click="download.run(backup.id)"
          >
            {{ $t('settings.backup.history.download.label') }}
          </DownloadButton>
        </template>
      </SettingsCard>

      <SettingsCard
        :title="
          isNewest
            ? $t('settings.backup.history.sections.remove')
            : $t('settings.backup.history.sections.revert_or_remove')
        "
      >
        <template #notice>
          <ActionError :action="reversion" />
          <ActionError :action="removal" />
        </template>
        <template #actions>
          <ConfirmingButton
            v-if="!isNewest"
            variant="outlined"
            size="small"
            :title="$t('settings.backup.history.revert.title', { time: backup.time })"
            :message="$t('settings.backup.history.revert.message')"
            :confirm-label="$t('settings.backup.history.revert.proceed')"
            :loading="reversion.busy"
            :disabled="removal.busy"
            @confirm="reversion.run(backup.id, backup.time)"
          >
            {{ $t('settings.backup.history.revert.label') }}
          </ConfirmingButton>
          <RemoveButton
            class="w-100"
            :title="$t('settings.backup.history.remove.title', { time: backup.time })"
            :message="$t('settings.backup.history.remove.message')"
            :label="$t('settings.backup.history.remove.label')"
            :disabled="reversion.busy"
            @confirm="closeAfter(() => removal.run(backup!.id, backup!.time))"
          />
        </template>
      </SettingsCard>
    </template>
    <template #footer="{ close }">
      <DrawerFooter @close="close" />
    </template>
  </DetailDrawer>
</template>

<style scoped>
/* CSS kept: Vuetify's tint (variant="tonal") colours the text too. A diff's
   added and removed lines (drawn by the child viewer): tinted in the theme's
   colours. */
:deep(.diff-added) {
  background: rgba(var(--v-theme-success), 0.12);
}
:deep(.diff-removed) {
  background: rgba(var(--v-theme-error), 0.12);
}
</style>
