<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useModelForm } from '@/features/app/composables/useModelForm'
import DrawerTabs from '@/features/app/components/record/DrawerTabs.vue'
import InfoList from '../../components/InfoList.vue'
import { settingsPaths } from '../../paths'
import { userModel } from '../models'
import { privilegeGroup } from '../privilegeGroup'
import { useUsersStore } from '../stores/users'
import SshKeysField from './SshKeysField.vue'
import UserApiKeys from './UserApiKeys.vue'
import UserOtpCard from './UserOtpCard.vue'

/**
 * Drawer of a user (upstream's dialogUser.xml); adds one without `id`. The
 * firewall checks it as it is edited.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const text = useFieldText('settings.users.users')
const { editor, removal } = useUsersStore()

const form = useModelForm({
  schema: userModel,
  editor,
  id: () => props.id,
  closeTo: settingsPaths.usersUsers,
  idPrefix: 'user',
  textBase: 'settings.users.users',
  name: (saved) => saved.name,
  removal,
  // A rejected name or password may be about the shell or the scrambled one.
  dependsOn: { name: ['shell'], password: ['scrambled_password'] },
})

const isSystem = computed(() => form.saved?.scope === 'system')
const title = computed(() =>
  props.id ? form.name || t('settings.users.users.title_one') : t('settings.users.users.add')
)

const tabs = computed(() => [
  { id: 'basic', title: t('settings.users.users.drawer_tabs.basic') },
  { id: 'otp', title: t('settings.users.users.drawer_tabs.otp') },
  { id: 'ssh', title: t('settings.users.users.drawer_tabs.ssh') },
  ...(props.id ? [{ id: 'api', title: t('settings.users.users.drawer_tabs.api') }] : []),
])

/** The tabs with a message at one of their fields, which the open tab hides. */
const invalidTabs = computed(() => {
  const keys = Object.keys(form.errors)
  const tabOf = (key: string) =>
    key === 'otp_seed' ? 'otp' : key === 'authorizedkeys' ? 'ssh' : 'basic'
  return [...new Set(keys.map(tabOf))]
})
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="title"
  >
    <DrawerTabs
      id-prefix="user"
      :tabs="tabs"
      :invalid="invalidTabs"
    >
      <template #basic>
        <SectionCard :title="text.section('user')">
          <InfoList
            v-if="id"
            :items="[
              [text.label('scope'), form.saved?.scope ?? ''],
              [text.label('uid'), form.saved?.uid ?? ''],
            ]"
          />
          <CheckField v-bind="form.check('disabled')" />
          <TextField v-bind="form.text('name')" />
          <TextField
            v-bind="form.text('password')"
            type="password"
          />
          <CheckField v-bind="form.check('scrambled_password')" />
          <TextField v-bind="form.text('descr')" />
          <TextField v-bind="form.text('email')" />
          <TextAreaField v-bind="form.text('comment')" />
          <TextField v-bind="form.text('landing_page')" />
          <SelectField v-bind="form.select('language')" />
          <SelectField v-bind="form.select('shell')" />
          <TextField v-bind="form.text('expires')" />
        </SectionCard>

        <SectionCard :title="text.section('membership')">
          <MultiSelectField v-bind="form.multi('group_memberships')" />
          <MultiSelectField
            v-bind="form.multi('priv')"
            :group-of="privilegeGroup"
          />
        </SectionCard>

        <RecordRemoval
          v-if="id"
          v-bind="form.removal"
          :label="$t('settings.users.users.remove.button')"
          :disabled="isSystem"
        >
          <template
            v-if="isSystem"
            #default
            >{{ $t('settings.users.users.remove.system') }}</template
          >
        </RecordRemoval>
      </template>

      <template #otp>
        <UserOtpCard
          v-if="form.draft"
          v-model="form.draft.otp_seed"
          :saved-uri="form.saved?.otp_uri"
          :username="form.draft.name"
          :error="form.text('otp_seed').error"
        />
      </template>

      <template #ssh>
        <!-- Keyed, so a key left in its input does not reach the next user. -->
        <SshKeysField
          :key="id"
          v-bind="form.text('authorizedkeys')"
        />
      </template>

      <template
        v-if="id"
        #api
      >
        <UserApiKeys
          :uuid="id"
          :username="form.name"
        />
      </template>
    </DrawerTabs>
  </EditorDrawer>
</template>
