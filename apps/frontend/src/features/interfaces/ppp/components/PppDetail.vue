<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { PPP_TYPES } from '@shared/zod/interfaces/ppp.dto'
import type { Option } from '@shared/zod/common.dto'
import CheckField from '@/features/app/components/form/CheckField.vue'
import DrawerTabs from '@/features/app/components/record/DrawerTabs.vue'
import InterfacesField from '@/features/app/components/form/InterfacesField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedSwitch from '@/features/app/components/record/AdvancedSwitch.vue'
import FormCard from '@/features/app/components/record/FormCard.vue'
import RecordForm from '@/features/app/components/record/RecordForm.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import RecordRemoval from '@/features/app/components/record/RecordRemoval.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { interfacesPaths } from '../../paths'
import {
  appliesTo,
  linkFields,
  prefixLengths,
  pppModel,
  requiredOf,
  type LinkField,
  type PppField,
} from '../models'
import { usePppStore } from '../stores/ppp'
import { planSettings, useServiceProvidersStore } from '../stores/serviceProviders'

/**
 * Drawer of a point-to-point link (legacy interfaces_ppps_edit.php); adds one
 * without `id`. Its fields depend on its type. A link that an interface is on
 * keeps its type: the type names the device that the interface refers to.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const text = useFieldText('interfaces.ppp')
const store = usePppStore()
const { editor, removal } = store
const providers = useServiceProvidersStore()

const form = useRecordForm({
  schema: pppModel,
  editor,
  id: () => props.id,
  closeTo: interfacesPaths.pointToPoint,
  idPrefix: 'ppp',
  textBase: 'interfaces.ppp',
  applies: Object.fromEntries(
    Object.entries(appliesTo).map(([key, holds]) => [
      key,
      (draft: { type: string }) => holds(draft.type),
    ])
  ),
})

const type = computed(() => form.draft?.type ?? '')
const isModem = computed(() => type.value === 'ppp')
/** The interface on the link, e.g. wan: it keeps its type, and it is not removed. */
const assigned = computed(
  () => store.list.rows.find((row) => row.id === props.id)?.assigned ?? null
)
const has = (key: PppField) => appliesTo[key](type.value)
const required = (key: PppField) => requiredOf(type.value, key, form.draft?.ondemand ?? false)
/** The link has a password stored, which an empty field keeps. */
const hasPassword = computed(() => !!props.id && (form.saved?.password_set ?? false))

const types = PPP_TYPES.map((value) => ({ value, label: text.option('type', value) }))
const typeLabel = computed(() => types.find((option) => option.value === type.value)?.label ?? '')

/** The ports of the type, and any the link has that the firewall no longer offers. */
const portOptions = computed<Option[]>(() => {
  const offered = isModem.value ? store.ports.serial : store.ports.interface
  const missing = (form.draft?.ports ?? [])
    .filter((port) => !offered.some((option) => option.value === port))
    .map((port) => ({ value: port, label: port }))
  return [...offered, ...missing]
})

/** A modem's one serial device: the list of ports, chosen as a single select. */
const modemPort = computed(() => {
  const { modelValue, 'onUpdate:modelValue': update, ...binding } = form.multi('ports')
  return {
    ...binding,
    modelValue: modelValue[0] ?? '',
    'onUpdate:modelValue': (port: string) => update(port === '' ? [] : [port]),
  }
})

// A modem is on a serial device, the others on network devices: the user's switch between them
// drops the ports. A record that loads (the type was '' while there was no draft) keeps its own.
watch(type, (next, before) => {
  if (next === '' || before === '') return
  if ((next === 'ppp') !== (before === 'ppp')) form.set('ports', [])
})

// Each link's values follow its port when the choice of ports changes.
watch(
  () => form.draft?.ports,
  (ports, before) => {
    if (!ports || !before || ports === before) return
    for (const field of linkFields) {
      const values = form.draft?.[field] ?? []
      const byPort = new Map(before.map((port, i) => [port, values[i] ?? '']))
      form.set(
        field,
        ports.map((port) => byPort.get(port) ?? '')
      )
    }
  }
)

/** A value of one link: the `i`th of the field's list. Its tab names the port. */
function linkBinding(field: LinkField, i: number) {
  const values = form.draft?.[field] ?? []
  return {
    id: form.id(`${field}-${i}`),
    label: text.label(field),
    help: i === 0 ? text.help(field) : undefined,
    error: form.errors[field] as string | undefined,
    required: required(field),
    modelValue: values[i] ?? '',
    'onUpdate:modelValue': (value: string) => {
      const next = [...values]
      next[i] = value
      form.set(field, next)
    },
  }
}
const prefixes = prefixLengths.map((value) => ({ value, label: `/${value}` }))
/** A link per port chosen, on its tab, titled with the port's name: WAN rather than vtnet0. */
const links = computed(() =>
  (form.draft?.ports ?? []).map((port, i) => ({
    port,
    i,
    title: portOptions.value.find((option) => option.value === port)?.label ?? port,
  }))
)
const linkTabs = computed(() => links.value.map(({ port, title }) => ({ id: port, title })))
/** A link's message names its port; the field's own one is on each tab, so each is marked. */
const invalidLinks = computed(() =>
  linkFields.some((field) => form.errors[field] !== undefined)
    ? linkTabs.value.map((tab) => tab.id)
    : []
)

// The service provider picker of a modem: it fills in the form, and is not stored.
const country = ref('')
const provider = ref('')
const plan = ref('')
watch(
  isModem,
  (modem) => {
    if (modem) void providers.load()
  },
  { immediate: true }
)
const countryOptions = computed(() =>
  providers.countries.map(({ code, name }) => ({ value: code, label: name }))
)
const providerOptions = computed(() =>
  providers.providers(country.value).map((name) => ({ value: name, label: name }))
)
const plans = computed(() => providers.plans(country.value, provider.value))
const planOptions = computed(() =>
  plans.value.map((entry, i) => ({
    value: `${i}`,
    label: entry.cdma ? `${entry.name} (CDMA)` : `${entry.name} (${entry.apn})`,
  }))
)
watch(country, () => {
  provider.value = ''
  plan.value = ''
})
watch(provider, () => {
  plan.value = ''
})
watch(plan, (index) => {
  const chosen = plans.value[Number(index)]
  if (index === '' || !chosen) return
  const settings = planSettings(chosen)
  form.set('phone', settings.phone)
  form.set('apn', settings.apn)
  form.set('username', settings.username)
  form.set('password', settings.password)
  // A plan without a password removes the one stored, as the legacy page empties the field.
  form.set('password_clear', settings.password === '' && hasPassword.value)
})

/** The options of mpd, all of them advanced as on the legacy page. */
const modemAdvanced = ['apnum', 'simpin', 'pin_wait', 'initstr', 'connect_timeout'] as const
const flags = ['vjcomp', 'tcpmssfix', 'shortseq', 'acfcomp', 'protocomp'] as const
const linkParameters = ['bandwidth', 'mtu', 'mru', 'mrru'] as const
const linkAddresses = computed(() => (isModem.value ? [] : (['localip', 'gateway'] as const)))

const title = computed(() => (props.id ? t('interfaces.ppp.title_one') : t('interfaces.ppp.add')))

function remove(id: string) {
  void form.closeAfter(() => removal.run(id))
}
</script>

<template>
  <RecordForm
    :form="form"
    :title="title"
  >
    <FormCard>
      <RecordHeading
        v-if="id"
        :name="id"
      />
      <AdvancedSwitch
        :id="form.id('advanced')"
        v-model="form.advanced"
      />
      <TextField
        v-if="assigned"
        :id="form.id('type')"
        :label="text.label('type')"
        :model-value="typeLabel"
        :help="t('interfaces.ppp.type_assigned', { name: assigned })"
        readonly
      />
      <SelectField
        v-else
        v-bind="form.select('type')"
        :options="types"
      />
      <!-- A modem is on one serial device, not on network interfaces: no interface badges. -->
      <SelectField
        v-if="isModem"
        v-bind="modemPort"
        :options="portOptions"
        :help="text.hint('ports')"
        required
      />
      <InterfacesField
        v-else
        v-bind="form.interfaces('ports')"
        :options="portOptions"
        :help="text.help('ports')"
        required
      />
      <TextField v-bind="form.text('descr')" />
    </FormCard>

    <FormCard
      v-if="isModem"
      :title="text.section('provider')"
    >
      <SelectField
        :id="form.id('country')"
        v-model="country"
        :label="text.label('country')"
        :help="text.help('country')"
        :options="countryOptions"
        :placeholder="providers.file.loading ? t('interfaces.ppp.loading_providers') : undefined"
        :error="providers.file.error ? t('interfaces.ppp.errors.load_providers') : undefined"
      />
      <SelectField
        v-if="country"
        :id="form.id('provider_list')"
        v-model="provider"
        :label="text.label('provider_list')"
        :options="providerOptions"
      />
      <SelectField
        v-if="provider"
        :id="form.id('plan')"
        v-model="plan"
        :label="text.label('plan')"
        :help="text.help('plan')"
        :options="planOptions"
      />
    </FormCard>

    <FormCard :title="text.section('connection')">
      <TextField
        v-if="has('phone')"
        v-bind="form.text('phone')"
        :required="required('phone')"
      />
      <TextField
        v-if="has('apn')"
        v-bind="form.text('apn')"
      />
      <TextField
        v-bind="form.text('username')"
        :required="required('username')"
      />
      <TextField
        v-bind="form.text('password')"
        type="password"
        :required="required('password') && !id"
        :placeholder="hasPassword ? t('interfaces.ppp.keep_password') : undefined"
      />
      <!-- An empty field keeps the password: only a modem, whose password is optional, can drop it. -->
      <CheckField
        v-if="hasPassword && has('password_clear') && !form.draft?.password"
        v-bind="form.check('password_clear')"
      />
      <template v-if="has('provider')">
        <TextField v-bind="form.text('provider')" />
        <TextField v-bind="form.text('hostuniq')" />
      </template>
    </FormCard>

    <FormCard
      v-if="links.length > 0 && (!isModem || form.advanced)"
      :title="text.section('links')"
    >
      <DrawerTabs
        :id-prefix="form.id('links')"
        :tabs="linkTabs"
        :invalid="invalidLinks"
      >
        <template
          v-for="{ port, i } in links"
          :key="port"
          #[port]
        >
          <template v-if="!isModem">
            <template
              v-for="field in linkAddresses"
              :key="field"
            >
              <TextField v-bind="linkBinding(field, i)" />
              <SelectField
                v-bind="linkBinding(field === 'localip' ? 'subnet' : 'remotenet', i)"
                :options="prefixes"
              />
            </template>
          </template>
          <template v-if="form.advanced">
            <TextField
              v-for="field in linkParameters"
              :key="field"
              v-bind="linkBinding(field, i)"
              inputmode="numeric"
            />
          </template>
        </template>
      </DrawerTabs>
    </FormCard>

    <FormCard
      v-if="form.advanced"
      :title="text.section('advanced')"
    >
      <template v-if="isModem">
        <TextField
          v-for="key in modemAdvanced"
          :key="key"
          v-bind="form.text(key)"
        />
      </template>
      <CheckField v-bind="form.check('ondemand')" />
      <TextField
        v-bind="form.text('idletimeout')"
        :required="required('idletimeout')"
        inputmode="numeric"
      />
      <CheckField
        v-for="key in flags"
        :key="key"
        v-bind="form.check(key)"
      />
    </FormCard>

    <RecordRemoval
      v-if="id"
      :id="form.id('danger')"
      :action="removal"
      :title="t('interfaces.ppp.remove.title', { name: id })"
      :message="
        assigned
          ? t('interfaces.ppp.remove.assigned', { name: assigned })
          : t('interfaces.ppp.remove.message')
      "
      :label="t('interfaces.ppp.remove.label')"
      :disabled="!!assigned"
      @confirm="remove(id)"
    />
  </RecordForm>
</template>
