<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import DetailForm from '@/features/app/components/DetailForm.vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextAreaField from '@/features/app/components/form/TextAreaField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useRecordDrawer } from '@/features/app/composables/useRecordDrawer'
import RemoveButton from '@/features/app/components/RemoveButton.vue'
import ActionError from '@/features/app/components/ActionError.vue'
import DrawerTabs from '../../components/common/DrawerTabs.vue'
import InfoList from '../../components/common/InfoList.vue'
import SettingsCard from '@/features/app/components/SettingsCard.vue'
import { settingsPaths } from '../../paths'
import { useUsersStore } from '../stores/users'
import UserApiKeys from './UserApiKeys.vue'
import UserOtpCard from './UserOtpCard.vue'

/** Drawer for one user. Without `id` it creates one. */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const text = useFieldText('settings.users.users')
const { editor, removal } = useUsersStore()
const { draft, errors, save, closeAfter } = useRecordDrawer({
  editor,
  id: () => props.id,
  closeTo: settingsPaths.usersUsers,
  // A username is checked differently with a shell; a scrambled password needs no other.
  dependsOn: { name: ['shell'], password: ['scrambled_password'] },
})

/** The name as saved, not as edited. */
const name = computed(() => editor.detail?.form.name ?? '')
const title = computed(() =>
  props.id ? name.value || t('settings.users.users.title_one') : t('settings.users.users.add')
)

const tabs = computed(() => [
  {
    id: 'basic',
    title: t('settings.users.users.drawer_tabs.basic'),
    fields: [
      'disabled',
      'name',
      'password',
      'scrambled_password',
      'descr',
      'email',
      'comment',
      'landing_page',
      'language',
      'shell',
      'expires',
      'group_memberships',
      'priv',
    ],
  },
  { id: 'otp', title: t('settings.users.users.drawer_tabs.otp'), fields: ['otp_seed'] },
  { id: 'ssh', title: t('settings.users.users.drawer_tabs.ssh'), fields: ['authorizedkeys'] },
  ...(props.id
    ? [{ id: 'api', title: t('settings.users.users.drawer_tabs.api'), fields: [] }]
    : []),
])

function remove(id: string) {
  void closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <!-- No errors for the form: DrawerTabs shows the summary. -->
  <DetailForm
    v-slot="{ detail }"
    :title="title"
    :close-to="settingsPaths.usersUsers"
    form-id="user-form"
    :editor="editor"
    @submit="save"
  >
    <DrawerTabs
      v-if="draft"
      id-prefix="user"
      :tabs="tabs"
      :errors="errors"
      :field-label="text.label"
    >
      <template #basic>
        <SettingsCard :title="text.section('user')">
          <template
            v-if="id"
            #info
          >
            <InfoList
              :items="[
                [text.label('scope'), detail.scope],
                [text.label('uid'), detail.uid],
              ]"
            />
          </template>
          <CheckField
            id="user-disabled"
            v-model="draft.disabled"
            :label="text.label('disabled')"
            :help="text.help('disabled')"
            :error="errors.disabled"
          />
          <TextField
            id="user-name"
            v-model="draft.name"
            :label="text.label('name')"
            :error="errors.name"
          />
          <TextField
            id="user-password"
            v-model="draft.password"
            type="password"
            :label="text.label('password')"
            :error="errors.password"
          />
          <CheckField
            id="user-scrambled_password"
            v-model="draft.scrambled_password"
            :label="text.label('scrambled_password')"
            :help="text.help('scrambled_password')"
            :error="errors.scrambled_password"
          />
          <TextField
            id="user-descr"
            v-model="draft.descr"
            :label="text.label('descr')"
            :help="text.help('descr')"
            :error="errors.descr"
          />
          <TextField
            id="user-email"
            v-model="draft.email"
            :label="text.label('email')"
            :help="text.help('email')"
            :error="errors.email"
          />
          <TextAreaField
            id="user-comment"
            v-model="draft.comment"
            :label="text.label('comment')"
            :help="text.help('comment')"
            :error="errors.comment"
          />
          <TextField
            id="user-landing_page"
            v-model="draft.landing_page"
            :label="text.label('landing_page')"
            :help="text.help('landing_page')"
            :placeholder="text.placeholder('landing_page')"
            :error="errors.landing_page"
          />
          <SelectField
            id="user-language"
            v-model="draft.language"
            :label="text.label('language')"
            :options="detail.options.language"
            :error="errors.language"
          />
          <SelectField
            id="user-shell"
            v-model="draft.shell"
            :label="text.label('shell')"
            :options="detail.options.shell"
            :error="errors.shell"
          />
          <TextField
            id="user-expires"
            v-model="draft.expires"
            :label="text.label('expires')"
            :help="text.help('expires')"
            :error="errors.expires"
          />
        </SettingsCard>

        <SettingsCard :title="text.section('membership')">
          <MultiSelectField
            id="user-group_memberships"
            v-model="draft.group_memberships"
            :label="text.label('group_memberships')"
            :options="detail.options.group_memberships"
            :error="errors.group_memberships"
          />
          <MultiSelectField
            id="user-priv"
            v-model="draft.priv"
            :label="text.label('priv')"
            :options="detail.options.priv"
            :error="errors.priv"
          />
        </SettingsCard>

        <template v-if="id">
          <SettingsCard :title="text.section('remove')">
            <template #notice>
              <ActionError :action="removal" />
            </template>
            <template #actions>
              <RemoveButton
                :title="$t('settings.users.users.remove.title', { name })"
                :message="$t('settings.users.users.remove.message')"
                :label="$t('settings.users.users.remove.button')"
                :disabled="detail.scope === 'system'"
                @confirm="remove(id)"
              />
              <p
                v-if="detail.scope === 'system'"
                class="small text-body-secondary w-100 mb-0"
              >
                {{ $t('settings.users.users.remove.system') }}
              </p>
            </template>
          </SettingsCard>
        </template>
      </template>

      <template #otp>
        <UserOtpCard
          v-model="draft.otp_seed"
          :error="errors.otp_seed"
        />
      </template>

      <template #ssh>
        <SettingsCard :title="text.section('ssh')">
          <TextAreaField
            id="user-authorizedkeys"
            v-model="draft.authorizedkeys"
            monospace
            :label="text.label('authorizedkeys')"
            :error="errors.authorizedkeys"
          />
        </SettingsCard>
      </template>

      <template
        v-if="id"
        #api
      >
        <UserApiKeys
          :uuid="id"
          :username="name"
        />
      </template>
    </DrawerTabs>
  </DetailForm>
</template>
