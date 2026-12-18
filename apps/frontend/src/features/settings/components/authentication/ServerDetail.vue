<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import type { AuthServerField } from '@shared/zod/settings/authentication/servers.dto'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import RecordForm from '@/features/app/components/record/RecordForm.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import {
  ldapPorts,
  ldapTemplates,
  appliesTo,
  ldapTypes,
  serverModel,
} from '../../authentication/models'
import InfoList from '../common/InfoList.vue'
import { settingsPaths } from '../../paths'
import { useAuthServersStore } from '../../stores/authentication/servers'

/**
 * Drawer of an authentication server (legacy system_authservers.php); adds one
 * without `id`. Its fields depend on its type, and a connector can add more.
 * The type and the name of a server are fixed once it is saved.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const text = useFieldText('settings.authentication.servers')
const store = useAuthServersStore()
const { editor, removal } = store

const form = useRecordForm({
  schema: serverModel,
  editor,
  id: () => props.id,
  closeTo: settingsPaths.authenticationServers,
  idPrefix: 'server',
  textBase: 'settings.authentication.servers',
})

const type = computed(() => form.draft?.type ?? '')
/** The field is one of the server's type. */
const has = (key: keyof typeof serverModel) => appliesTo[key](type.value)
const isLdap = computed(() => ldapTypes.includes(type.value))
const isRadius = computed(() => type.value === 'radius')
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
  <RecordForm
    :form="form"
    :title="title"
  >
    <FormCard :title="$t('settings.authentication.servers.sections.server')">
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
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="$t('settings.authentication.servers.remove.title', { name })"
      :message="$t('settings.authentication.servers.remove.message')"
      :label="$t('settings.authentication.servers.remove.label')"
      @confirm="remove(id)"
    />
  </RecordForm>
</template>
