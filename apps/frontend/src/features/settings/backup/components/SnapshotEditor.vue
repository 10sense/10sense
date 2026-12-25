<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useEditorDraft } from '@/features/app/composables/useEditorDraft'
import { useMessage } from '@/lib/useMessage'
import RemoveButton from '@/features/app/components/RemoveButton.vue'
import ConfirmingButton from '@/features/app/components/ConfirmingButton.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import InfoList from '../../components/InfoList.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import { settingsPaths } from '../../paths'
import { useSnapshotsStore } from '../stores/snapshots'

/** Drawer for one snapshot. Without `id` it creates one. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { render } = useMessage()
const text = useFieldText('settings.backup.snapshots')
const { editor, list, removal, activation } = useSnapshotsStore()
const { draft, save, closeAfter, clean, pending, reload } = useEditorDraft({
  editor,
  id: () => props.id,
  closeTo: settingsPaths.backupSnapshots,
})

/** Why there is nothing to edit: snapshots are not supported, or this one is gone. */
const unavailable = computed(() => {
  const reason = editor.detail?.unavailable
  return reason ? render(reason) : undefined
})
/** For the form: a record without anything to edit has no form. */
const formEditor = computed(() =>
  unavailable.value
    ? {
        detail: null,
        loading: false,
        loadError: null,
        validations: {},
        saving: false,
        saveError: null,
      }
    : editor
)

/** null for a new one. The list's is newer: it is loaded again after an activation. */
const snapshot = computed(() => {
  const opened = editor.detail?.snapshot
  return opened ? (list.rows.find(({ id }) => id === opened.id) ?? opened) : null
})

/** As saved, not as edited. */
const name = computed(() => editor.detail?.form.name ?? '')
const title = computed(() =>
  props.id
    ? name.value || t('settings.backup.snapshots.title_one')
    : t('settings.backup.snapshots.new')
)

const info = computed((): [label: string, value: string][] =>
  snapshot.value
    ? [
        [text.label('active'), render(snapshot.value.active)],
        [text.label('mountpoint'), snapshot.value.mountpoint],
        [text.label('size'), snapshot.value.size],
        [
          text.label('created'),
          t('settings.backup.snapshots.created_at', { time: snapshot.value.created }),
        ],
      ]
    : []
)

function remove(id: string) {
  void closeAfter(() => removal.run(id, name.value))
}

function activate(id: string) {
  void activation.run(id, name.value)
}
</script>

<template>
  <FormDrawer
    :title="title"
    :close-to="settingsPaths.backupSnapshots"
    form-id="snapshot-form"
    :clean="clean"
    :verifying="pending"
    :editor="formEditor"
    :unavailable="unavailable"
    :retry="reload"
    @submit="save"
  >
    <!-- draft is null for a moment after the record has loaded. -->
    <template v-if="draft">
      <SectionCard :title="$t('settings.backup.snapshots.sections.snapshot')">
        <template #info>
          <InfoList
            v-if="snapshot"
            :items="info"
          />
        </template>
        <TextField
          id="snapshot-name"
          v-model="draft.name"
          :label="text.label('name')"
          name="name"
        />
        <TextAreaField
          id="snapshot-note"
          v-model="draft.note"
          :label="text.label('note')"
          name="note"
          :rows="6"
        />
      </SectionCard>

      <SectionCard
        v-if="snapshot"
        :title="
          snapshot.onReboot
            ? $t('settings.backup.snapshots.sections.remove')
            : $t('settings.backup.snapshots.sections.activate_or_remove')
        "
      >
        <template #notice>
          <ActionError :action="activation" />
          <ActionError :action="removal" />
        </template>
        <template #actions>
          <ConfirmingButton
            v-if="!snapshot.onReboot"
            variant="outlined"
            size="small"
            :title="$t('settings.backup.snapshots.activate.title', { name })"
            :message="$t('settings.backup.snapshots.activate.message')"
            :confirm-label="$t('settings.backup.snapshots.activate.proceed')"
            :loading="activation.busy"
            :disabled="removal.busy"
            @confirm="activate(snapshot.id)"
          >
            {{ $t('settings.backup.snapshots.activate.label') }}
          </ConfirmingButton>
          <RemoveButton
            class="w-100"
            :title="$t('settings.backup.snapshots.remove.title', { name })"
            :message="$t('settings.backup.snapshots.remove.message')"
            :label="$t('settings.backup.snapshots.remove.label')"
            :disabled="snapshot.isActive || activation.busy"
            @confirm="remove(snapshot.id)"
          />
          <p
            v-if="snapshot.isActive"
            class="text-body-small text-medium-emphasis w-100 mb-0"
          >
            {{ $t('settings.backup.snapshots.remove.active_notice') }}
          </p>
        </template>
      </SectionCard>
    </template>
  </FormDrawer>
</template>
