<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import type { AuthServerField } from '@shared/zod/settings/authentication/servers.dto'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useModelForm } from '@/features/app/composables/useModelForm'
import {
  appliesTo,
  ldapPorts,
  ldapTemplates,
  ldapTypes,
  passwordDurations,
  passwordLengths,
  serverModel,
  type ServerForm,
} from '../models'
import InfoList from '../../components/InfoList.vue'
import { settingsPaths } from '../../paths'
import { useAuthServersStore } from '../stores/servers'

/**
 * Drawer of an authentication server (legacy system_authservers.php); adds one
 * without `id`. Its fields depend on its type, and a connector can add more.
 * The type and the name of a server are fixed once it is saved. The local
 * database has the password policy of its accounts instead, and is not removed.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const text = useFieldText('settings.authentication.servers')
const store = useAuthServersStore()
const { editor, removal } = store

const policyOn = (draft: ServerForm) => draft.enable_password_policy_constraints

const form = useModelForm({
  schema: serverModel,
  editor,
  id: () => props.id,
  closeTo: settingsPaths.authenticationServers,
  idPrefix: 'server',
  textBase: 'settings.authentication.servers',
  applies: {
    password_policy_duration: policyOn,
    password_policy_length: policyOn,
    password_policy_complexity: policyOn,
    password_policy_compliance: policyOn,
  },
})

const type = computed(() => form.draft?.type ?? '')
/** The field is one of the server's type. */
const has = (key: keyof typeof serverModel) => appliesTo[key](type.value)
const isLdap = computed(() => ldapTypes.includes(type.value))
const isRadius = computed(() => type.value === 'radius')
const isLocal = computed(() => type.value === 'local')
/** The fields that the connector of the type adds. */
const extra = computed(
  () => store.catalog?.types.find((entry) => entry.type === type.value)?.fields ?? []
)

const typeLabel = computed(
  () => form.options('type').find((option) => option.value === type.value)?.label ?? type.value
)
const name = computed(() => form.saved?.name ?? '')
const title = computed(() =>
  props.id
    ? name.value || t('settings.authentication.servers.title_one')
    : t('settings.authentication.servers.add')
)

/** The choices of a field that has a few fixed ones. */
const choices = (key: string, values: readonly string[]) =>
  values.map((value) => ({ value, label: text.option(key, value) }))
const transports = choices('ldap_urltype', Object.keys(ldapPorts))
// Numerals: the value is the label, nothing to translate.
const protocols = ['3', '2'].map((value) => ({ value, label: value }))
const scopes = choices('ldap_scope', ['one', 'subtree'])
const services = choices('radius_srvcs', ['both', 'auth'])
const templates = choices('ldap_tmpltype', Object.keys(ldapTemplates))

/** The values to choose from, and the stored one if it is another, so that a save keeps it. */
const withStored = (values: readonly string[], stored: string | undefined) =>
  stored && !values.includes(stored) ? [...values, stored] : values
const durations = computed(() =>
  withStored(passwordDurations, form.saved?.password_policy_duration).map((value) => ({
    value,
    label:
      value === '0'
        ? t('settings.authentication.servers.fields.password_policy_duration.options.disabled')
        : t('settings.authentication.servers.fields.password_policy_duration.options.days', {
            count: Number(value),
          }),
  }))
)
const lengths = computed(() =>
  withStored(passwordLengths, form.saved?.password_policy_length).map((value) => ({
    value,
    label: value,
  }))
)

// What the legacy page's script does: the transport sets the port, and the template the user attribute.
watch(
  () => form.draft?.ldap_urltype,
  (transport, before) => {
    if (before !== undefined && transport !== undefined && ldapPorts[transport]) {
      form.set('ldap_port', ldapPorts[transport])
    }
  }
)
const template = ref('open')
watch(template, (value) => form.set('ldap_attr_user', ldapTemplates[value] ?? 'cn'))

/** A field of a connector: the plugin gives its texts, which the firewall translates. */
const extraText = (field: AuthServerField) => ({
  label: field.label,
  help: field.help || undefined,
})

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="title"
  >
    <FormCard
      v-if="isLocal"
      :title="$t('settings.authentication.servers.sections.password_policy')"
    >
      <CheckField v-bind="form.check('enable_password_policy_constraints')" />
      <SelectField
        v-if="form.applies('password_policy_duration')"
        v-bind="form.select('password_policy_duration')"
        :options="durations"
      />
      <SelectField
        v-if="form.applies('password_policy_length')"
        v-bind="form.select('password_policy_length')"
        :options="lengths"
      />
      <CheckField
        v-if="form.applies('password_policy_complexity')"
        v-bind="form.check('password_policy_complexity')"
      />
      <CheckField
        v-if="form.applies('password_policy_compliance')"
        v-bind="form.check('password_policy_compliance')"
      />
    </FormCard>
    <FormCard
      v-else
      :title="$t('settings.authentication.servers.sections.server')"
    >
      <TextField
        v-bind="form.text('name')"
        :readonly="!!id"
      />
      <InfoList
        v-if="id"
        :items="[[text.label('type'), typeLabel]]"
      />
      <SelectField
        v-else
        v-bind="form.select('type')"
      />
      <TextField
        v-if="has('host')"
        v-bind="form.text('host')"
      />
      <template v-if="isLdap">
        <TextField
          v-bind="form.text('ldap_port')"
          inputmode="numeric"
        />
        <SelectField
          v-bind="form.select('ldap_urltype')"
          :options="transports"
        />
        <SelectField
          v-bind="form.select('ldap_protver')"
          :options="protocols"
        />
      </template>
      <template v-if="isRadius">
        <TextField
          v-bind="form.text('radius_secret')"
          type="password"
          :placeholder="id ? $t('settings.authentication.servers.keep_secret') : undefined"
        />
        <SelectField
          v-bind="form.select('radius_srvcs')"
          :options="services"
        />
        <TextField
          v-bind="form.text('radius_auth_port')"
          inputmode="numeric"
        />
        <TextField
          v-if="form.draft?.radius_srvcs === 'both'"
          v-bind="form.text('radius_acct_port')"
          inputmode="numeric"
        />
        <TextField
          v-bind="form.text('radius_timeout')"
          inputmode="numeric"
        />
        <TextField v-bind="form.text('radius_stationid')" />
      </template>
    </FormCard>

    <template v-if="isLdap">
      <FormCard :title="$t('settings.authentication.servers.sections.bind')">
        <TextField v-bind="form.text('ldap_binddn')" />
        <TextField
          v-bind="form.text('ldap_bindpw')"
          type="password"
          :placeholder="id ? $t('settings.authentication.servers.keep_secret') : undefined"
        />
      </FormCard>
      <FormCard :title="$t('settings.authentication.servers.sections.search')">
        <SelectField
          v-bind="form.select('ldap_scope')"
          :options="scopes"
        />
        <TextField v-bind="form.text('ldap_basedn')" />
        <TextField v-bind="form.text('ldap_authcn')" />
        <TextField v-bind="form.text('ldap_extended_query')" />
        <SelectField
          v-if="!id"
          id="server-ldap_tmpltype"
          v-model="template"
          :label="text.label('ldap_tmpltype')"
          :options="templates"
        />
        <TextField v-bind="form.text('ldap_attr_user')" />
      </FormCard>
    </template>

    <FormCard
      v-if="isLdap || isRadius"
      :title="$t('settings.authentication.servers.sections.users')"
    >
      <CheckField
        v-if="isLdap"
        v-bind="form.check('ldap_read_properties')"
      />
      <CheckField v-bind="form.check('sync_memberof')" />
      <TextField
        v-if="isLdap"
        v-bind="form.text('ldap_attr_memberof')"
      />
      <MultiSelectField v-bind="form.multi('sync_default_groups')" />
      <CheckField
        v-if="isLdap"
        v-bind="form.check('sync_memberof_constraint')"
      />
      <MultiSelectField v-bind="form.multi('sync_memberof_groups')" />
      <CheckField v-bind="form.check('sync_create_local_users')" />
    </FormCard>

    <FormCard
      v-if="extra.length > 0"
      :title="$t('settings.authentication.servers.sections.options')"
    >
      <template
        v-for="field in extra"
        :key="field.name"
      >
        <CheckField
          v-if="field.kind === 'checkbox'"
          v-bind="{ ...form.check(field.name as never), ...extraText(field) }"
        />
        <SelectField
          v-else-if="field.kind === 'select'"
          v-bind="{ ...form.select(field.name as never), ...extraText(field) }"
          :options="field.options"
        />
        <TextField
          v-else
          v-bind="{ ...form.text(field.name as never), ...extraText(field) }"
        />
      </template>
    </FormCard>

    <RecordRemoval
      v-if="id && !isLocal"
      :id="form.id('danger')"
      :action="removal"
      :title="$t('settings.authentication.servers.remove.title', { name })"
      :message="$t('settings.authentication.servers.remove.message')"
      :label="$t('settings.authentication.servers.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
