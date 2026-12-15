<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import DetailForm from '@/features/app/components/DetailForm.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useRecordDrawer } from '@/features/app/composables/useRecordDrawer'
import RemoveButton from '@/features/app/components/RemoveButton.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import InfoList from '../../components/common/InfoList.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { settingsPaths } from '../../paths'
import { useTunablesStore } from '../stores/tunables'

/** Drawer for one tunable. Without `id` it creates one. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const text = useFieldText('settings.hardware.tunables')
const { editor, removal } = useTunablesStore()
const { draft, errors, save, closeAfter } = useRecordDrawer({
  editor,
  id: () => props.id,
  closeTo: settingsPaths.hardwareTunables,
})

/** The name as saved, not as edited. */
const name = computed(() => editor.detail?.form.tunable ?? '')
/** For the messages about removing it: as in the list when it has none. */
const shownName = computed(() => name.value || '–')
const title = computed(() =>
  props.id
    ? name.value || t('settings.hardware.tunables.title_one')
    : t('settings.hardware.tunables.add')
)

function remove(id: string) {
  void closeAfter(() => removal.run(id, shownName.value))
}
</script>

<template>
  <DetailForm
    v-slot="{ detail }"
    :title="title"
    :close-to="settingsPaths.hardwareTunables"
    form-id="tunable-form"
    :editor="editor"
    @submit="save"
  >
    <!-- draft is null for a moment after the record has loaded. -->
    <template v-if="draft">
      <SettingsCard :title="text.section('tunable')">
        <template
          v-if="id"
          #info
        >
          <InfoList
            :items="[
              [text.label('type'), text.option('type', detail.type)],
              [text.label('default_value'), detail.defaultValue],
            ]"
          />
        </template>
        <TextField
          id="tunable-tunable"
          v-model="draft.tunable"
          :label="text.label('tunable')"
          :error="errors.tunable"
        />
        <TextField
          id="tunable-value"
          v-model="draft.value"
          :label="text.label('value')"
          :error="errors.value"
        />
        <TextField
          id="tunable-descr"
          v-model="draft.descr"
          :label="text.label('descr')"
          :error="errors.descr"
        />
      </SettingsCard>

      <SettingsCard
        v-if="id"
        :title="text.section('remove')"
      >
        <template #notice>
          <ActionError :action="removal" />
        </template>
        <template #actions>
          <RemoveButton
            :title="$t('settings.hardware.tunables.remove.title', { name: shownName })"
            :message="$t('settings.hardware.tunables.remove.message')"
            :label="$t('settings.hardware.tunables.remove.label')"
            :disabled="detail.isSystemDefault"
            @confirm="remove(id)"
          />
          <p
            v-if="detail.isSystemDefault"
            class="small text-body-secondary w-100 mb-0"
          >
            {{ $t('settings.hardware.tunables.system_default') }}
          </p>
        </template>
      </SettingsCard>
    </template>
  </DetailForm>
</template>
