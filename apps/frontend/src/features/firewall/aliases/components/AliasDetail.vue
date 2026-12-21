<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useTranslation } from 'i18next-vue'
import CheckField from '@/features/app/components/form/CheckField.vue'
import MultiSelectField from '@/features/app/components/form/MultiSelectField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TagSelectField from '@/features/app/components/form/TagSelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import EditorDrawer from '@/features/app/components/EditorDrawer.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useModelForm } from '@/features/app/composables/useModelForm'
import { firewallPaths } from '../../paths'
import { aliasModel, aliasTypes, fetchedTypes, refreshedTypes } from '../models'
import { useAliasLookupsStore } from '../stores/aliasLookups'
import { useAliasesStore } from '../stores/aliases'
import GeoipCountriesField from './GeoipCountriesField.vue'
import RefreshFrequencyField from './RefreshFrequencyField.vue'

/**
 * Drawer of an alias (alias.volt's dialog); adds one without `id`. Its type
 * decides what else it asks, as upstream's type switch: the content is typed
 * in, or chosen from countries, aliases or user groups.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const { editor, removal } = useAliasesStore()
const lookups = useAliasLookupsStore()
onMounted(() => {
  if (!lookups.regions.data) void lookups.regions.load()
  // Both change with the aliases and the users: fresh for each drawer.
  void lookups.userGroups.load()
  void lookups.networkAliases.load()
})

const fetched = (type: string) => fetchedTypes.includes(type)

const form = useModelForm({
  schema: aliasModel,
  editor,
  id: () => props.id,
  closeTo: firewallPaths.aliasesList,
  idPrefix: 'firewall-alias',
  textBase: 'firewall.aliases',
  applies: {
    proto: ({ type }) => type === 'geoip' || type === 'asn',
    updatefreq: ({ type }) => refreshedTypes.includes(type),
    content: ({ type }) => type !== 'external',
    path_expression: ({ type }) => type === 'urljson',
    authtype: ({ type }) => fetched(type),
    username: ({ type, authtype }) =>
      fetched(type) && (authtype === 'Basic' || authtype === 'Header'),
    password: ({ type, authtype }) => fetched(type) && authtype !== '',
    interface: ({ type }) => type === 'dynipv6host',
    counters: ({ type }) => type !== 'port',
    expire: ({ type }) => type === 'external',
  },
})

/** The alias as loaded or last saved, by its name. */
const name = computed(() => form.saved?.name ?? '')
const type = computed(() => form.draft?.type ?? '')
const authtype = computed(() => form.draft?.authtype ?? '')

const typeOptions = computed(() =>
  form.options('type').map((option) => ({
    ...option,
    label: (aliasTypes as readonly string[]).includes(option.value)
      ? t(`firewall.aliases.types.${option.value as (typeof aliasTypes)[number]}`)
      : option.label,
  }))
)

/** Upstream names the credentials after the authorization. */
const usernameLabel = computed(() =>
  authtype.value === 'Header'
    ? t('firewall.aliases.fields.username.header')
    : t('firewall.aliases.fields.username.label')
)
const passwordLabel = computed(() =>
  authtype.value === 'Basic'
    ? t('firewall.aliases.fields.password.label')
    : t('firewall.aliases.fields.password.token')
)

const content = computed(() => form.tags('content'))
/** What the content is chosen from; none to type it in. */
const contentOptions = computed(() =>
  type.value === 'networkgroup'
    ? (lookups.networkAliases.data ?? [])
    : type.value === 'authgroup'
      ? (lookups.userGroups.data ?? [])
      : undefined
)

function remove(id: string) {
  void form.closeAfter(() => removal.run(id, name.value))
}
</script>

<template>
  <EditorDrawer
    v-bind="form.drawer"
    :title="id ? t('firewall.aliases.title_one') : t('firewall.aliases.new')"
  >
    <FormCard>
      <CheckField v-bind="form.check('enabled')" />
      <TextField v-bind="form.text('name')" />
      <SelectField
        v-bind="form.select('type')"
        :options="typeOptions"
      />
      <MultiSelectField
        v-if="form.applies('proto')"
        v-bind="form.multi('proto')"
      />
      <TagSelectField v-bind="form.multi('categories')" />
      <RefreshFrequencyField
        v-if="form.applies('updatefreq')"
        v-bind="form.text('updatefreq')"
      />
      <template v-if="form.applies('content')">
        <GeoipCountriesField
          v-if="type === 'geoip'"
          :id="content.id"
          :model-value="content.modelValue"
          :label="content.label"
          :required="content.required"
          :error="content.error"
          :regions="lookups.regions.data ?? []"
          @update:model-value="content['onUpdate:modelValue']"
        />
        <TagSelectField
          v-else
          v-bind="content"
          :options="contentOptions"
        />
      </template>
      <TextField
        v-if="form.applies('path_expression')"
        v-bind="form.text('path_expression')"
      />
      <SelectField
        v-if="form.applies('authtype')"
        v-bind="form.select('authtype')"
      />
      <TextField
        v-if="form.applies('username')"
        v-bind="form.text('username')"
        :label="usernameLabel"
      />
      <TextField
        v-if="form.applies('password')"
        v-bind="form.text('password')"
        type="password"
        :label="passwordLabel"
      />
      <SelectField
        v-if="form.applies('interface')"
        v-bind="form.select('interface')"
      />
      <CheckField
        v-if="form.applies('counters')"
        v-bind="form.check('counters')"
      />
      <TextField
        v-if="form.applies('expire')"
        v-bind="form.text('expire')"
        inputmode="numeric"
      />
      <TextField v-bind="form.text('description')" />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('firewall.aliases.remove.title')"
      :message="t('firewall.aliases.remove.message')"
      :label="t('firewall.aliases.remove.label')"
      @confirm="remove(id)"
    />
  </EditorDrawer>
</template>
