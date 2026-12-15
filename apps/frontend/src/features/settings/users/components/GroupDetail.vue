<script setup lang="ts">
import { computed, ref } from 'vue'
import { useTranslation } from 'i18next-vue'
import DetailForm from '@/features/app/components/DetailForm.vue'
import IpField from '@/features/app/components/form/IpField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useRecordDrawer } from '@/features/app/composables/useRecordDrawer'
import RemoveButton from '@/features/app/components/RemoveButton.vue'
import { settingsPaths } from '../../paths'
import { useGroupsStore } from '../stores/groups'
import ActionError from '@/features/app/components/ActionError.vue'
import { focusField } from '@/features/app/composables/focusField'
import InfoList from '../../components/common/InfoList.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'

/** Drawer for one group (upstream's dialogGroup.xml). Without `id` it creates one. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const text = useFieldText('settings.users.groups')
const { editor, removal } = useGroupsStore()
const { draft, errors, save, closeAfter } = useRecordDrawer({
  editor,
  id: () => props.id,
  closeTo: settingsPaths.usersGroups,
})

/** The name as saved, not as edited. */
const name = computed(() => editor.detail?.form.name ?? '')
const title = computed(() =>
  props.id ? name.value || t('settings.users.groups.title_one') : t('settings.users.groups.add')
)

/** The source networks field holds text that is not a network. */
const hasInvalidNetwork = ref(false)

function submit() {
  if (hasInvalidNetwork.value) focusField('group-source_networks')
  else void save()
}

function remove(id: string) {
  void closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <DetailForm
    :title="title"
    :close-to="settingsPaths.usersGroups"
    form-id="group-form"
    :editor="editor"
    @submit="submit"
  >
    <template #default="{ detail }">
      <!-- draft is null for a moment after the record has loaded. -->
      <template v-if="draft">
        <SettingsCard :title="$t('settings.users.groups.sections.group')">
          <template
            v-if="id"
            #info
          >
            <InfoList
              :items="[
                [text.label('scope'), detail.scope],
                [text.label('gid'), detail.gid],
              ]"
            />
          </template>
          <template #default>
            <TextField
              id="group-name"
              v-model="draft.name"
              :label="text.label('name')"
              :error="errors.name"
            />
            <TextField
              id="group-description"
              v-model="draft.description"
              :label="text.label('description')"
              :help="text.help('description')"
              :error="errors.description"
            />
          </template>
        </SettingsCard>

        <SettingsCard :title="$t('settings.users.groups.sections.access')">
          <MultiSelectField
            id="group-priv"
            v-model="draft.priv"
            :label="text.label('priv')"
            :options="detail.options.priv"
            :error="errors.priv"
          />
          <MultiSelectField
            id="group-member"
            v-model="draft.member"
            :label="text.label('member')"
            :help="text.help('member')"
            :options="detail.options.member"
            :error="errors.member"
          />
          <IpField
            id="group-source_networks"
            v-model="draft.source_networks"
            v-model:invalid="hasInvalidNetwork"
            multiple
            subnets
            :label="text.label('source_networks')"
            :help="text.help('source_networks')"
            :error="errors.source_networks"
          />
        </SettingsCard>

        <SettingsCard
          v-if="id"
          :title="$t('common.remove')"
        >
          <template #notice>
            <ActionError :action="removal" />
          </template>
          <template #actions>
            <RemoveButton
              :title="$t('settings.users.groups.remove.title', { name })"
              :message="$t('settings.users.groups.remove.message')"
              :label="$t('settings.users.groups.remove.label')"
              :disabled="detail.isSystem"
              @confirm="remove(id)"
            />
            <p
              v-if="detail.isSystem"
              class="small text-body-secondary w-100 mb-0"
            >
              {{ $t('settings.users.groups.remove.system') }}
            </p>
          </template>
        </SettingsCard>
      </template>
    </template>
  </DetailForm>
</template>
