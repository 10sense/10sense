<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useModelForm } from '@/features/app/composables/useModelForm'
import InfoList from '../../components/InfoList.vue'
import { settingsPaths } from '../../paths'
import { groupModel } from '../models'
import { privilegeGroup } from '../privilegeGroup'
import { useGroupsStore } from '../stores/groups'

/**
 * Drawer of a group (upstream's dialogGroup.xml); adds one without `id`. The
 * firewall checks it as it is edited.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const text = useFieldText('settings.users.groups')
const { editor, removal } = useGroupsStore()

const form = useModelForm({
  schema: groupModel,
  editor,
  id: () => props.id,
  closeTo: settingsPaths.usersGroups,
  idPrefix: 'group',
  textBase: 'settings.users.groups',
})

/** The name as saved, not as edited. */
const name = computed(() => form.saved?.name ?? '')
const isSystem = computed(() => form.saved?.scope === 'system')
const title = computed(() =>
  props.id ? name.value || t('settings.users.groups.title_one') : t('settings.users.groups.add')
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
    <FormCard :title="$t('settings.users.groups.sections.group')">
      <InfoList
        v-if="id"
        :items="[
          [text.label('scope'), form.saved?.scope ?? ''],
          [text.label('gid'), form.saved?.gid ?? ''],
        ]"
      />
      <TextField v-bind="form.text('name')" />
      <TextField v-bind="form.text('description')" />
    </FormCard>

    <FormCard :title="$t('settings.users.groups.sections.access')">
      <MultiSelectField
        v-bind="form.multi('priv')"
        :group-of="privilegeGroup"
      />
      <MultiSelectField v-bind="form.multi('member')" />
      <TagSelectField v-bind="form.tags('source_networks')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="$t('settings.users.groups.remove.title', { name })"
      :message="$t('settings.users.groups.remove.message')"
      :label="$t('settings.users.groups.remove.label')"
      :disabled="isSystem"
      @confirm="remove(id)"
    >
      <template v-if="isSystem">{{ $t('settings.users.groups.remove.system') }}</template>
    </RecordRemoval>
  </EditorDrawer>
</template>
