<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import { useEditorDraft } from '@/features/app/composables/useEditorDraft'
import InfoList from '../../components/InfoList.vue'
import OutputBlock from '../../components/OutputBlock.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import { settingsPaths } from '../../paths'
import { usePrivilegesStore } from '../stores/privileges'

/**
 * Drawer for one privilege. What it is comes from the list, which the tab
 * loads; who holds it is the record that is edited.
 */
const props = defineProps<{ id: string }>()

const store = usePrivilegesStore()
const { list, editor } = store
const { draft, save, clean, pending } = useEditorDraft({
  editor,
  id: () => props.id,
  closeTo: settingsPaths.usersPrivileges,
})

const privilege = computed(() => list.rows.find(({ id }) => id === props.id))

const { t } = useTranslation()
const isPending = computed(() => list.loading || (!store.isLoaded && !list.error))
const missing = computed(() =>
  !privilege.value && store.isLoaded && !list.loading && !list.error
    ? t('settings.common.drawer.not_found')
    : undefined
)

/**
 * Nothing can be edited until the privilege is known to exist: `get_item`
 * answers for any id, and `set_item` would assign it.
 */
const knownEditor = computed(() =>
  privilege.value
    ? editor
    : {
        detail: null,
        loading: isPending.value,
        // The page behind reports any other failure to load the list.
        loadError: list.denied ? list.error : null,
        denied: list.denied,
        validations: {},
        saving: false,
        saveError: null,
      }
)
</script>

<template>
  <FormDrawer
    :title="privilege?.name ?? $t('settings.users.privileges.title_one')"
    :close-to="settingsPaths.usersPrivileges"
    form-id="privilege-form"
    :clean="clean"
    :verifying="pending"
    :editor="knownEditor"
    :unavailable="missing"
    @submit="save"
  >
    <template v-if="privilege">
      <SectionCard :title="$t('settings.users.privileges.sections.privilege')">
        <template #info>
          <InfoList
            :items="[
              [$t('settings.users.privileges.fields.name.label'), privilege.name],
              [$t('settings.users.privileges.fields.id.label'), privilege.id],
              [$t('settings.users.privileges.fields.authority.label'), privilege.authority],
            ]"
          />
        </template>
      </SectionCard>

      <SectionCard
        :title="$t('settings.users.privileges.sections.match')"
        :description="$t('settings.users.privileges.sections.match_description')"
      >
        <template #info>
          <OutputBlock
            :label="$t('settings.users.privileges.fields.match.label')"
            :text="privilege.match"
          />
        </template>
      </SectionCard>

      <SectionCard
        v-if="draft && editor.detail"
        :title="$t('settings.users.privileges.sections.assigned')"
        :description="$t('settings.users.privileges.sections.assigned_description')"
      >
        <MultiSelectField
          id="privilege-users"
          v-model="draft.users"
          :label="$t('settings.users.privileges.fields.users.label')"
          :options="editor.detail.users"
          name="users"
        />
        <MultiSelectField
          id="privilege-groups"
          v-model="draft.groups"
          :label="$t('settings.users.privileges.fields.groups.label')"
          :options="editor.detail.groups"
          name="groups"
        />
      </SectionCard>
    </template>
  </FormDrawer>
</template>
