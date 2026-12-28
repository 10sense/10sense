<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { useTranslation } from 'i18next-vue'
import { LINK_TYPES } from '@shared/zod/interfaces/ppp.dto'
import CheckField from '@/features/app/components/form/CheckField.vue'
import InterfacesField from '@/features/app/components/form/InterfacesField.vue'
import IpField from '@/features/app/components/form/IpField.vue'
import SelectField from '@/features/app/components/form/SelectField.vue'
import TextField from '@/features/app/components/form/TextField.vue'
import AdvancedPanel from '@/features/app/components/form/AdvancedPanel.vue'
import DrawerTabs from '@/features/app/components/record/DrawerTabs.vue'
import SectionCard from '@/features/app/components/SectionCard.vue'
import FormDrawer from '@/features/app/components/FormDrawer.vue'
import RecordHeading from '@/features/app/components/record/RecordHeading.vue'
import { panelState } from '@/features/app/components/form/panelState'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { useRecordForm } from '@/features/app/composables/useRecordForm'
import { interfacesPaths } from '../../paths'
import { usePppRecord } from '../composables/usePppRecord'
import {
  isTunnel,
  linkApplies,
  linkModel,
  linkRequires,
  portDefaults,
  portFields,
  portParameters,
  prefixLengths,
  withChosen,
  type LinkField,
  type PortField,
} from '../models'
import { useLinkStore } from '../stores/link'
import PppRemoval from './PppRemoval.vue'

/**
 * Drawer of a PPPoE, PPTP or L2TP link (legacy interfaces_ppps_edit.php); adds
 * one without `id`. On one network port or more, each port with its own values
 * on its tab. A link that an interface is on keeps its type: the type names
 * the device that the interface refers to.
 */
const props = defineProps<{ id?: string }>()

const { t } = useTranslation()
const text = useFieldText('interfaces.ppp')
/** What a port's addresses mean to PPTP and L2TP: the port's own and the server's. */
const tunnelText = useFieldText('interfaces.ppp.tunnel')
const { editor } = useLinkStore()

const form = useRecordForm({
  schema: linkModel,
  editor,
  id: () => props.id,
  closeTo: interfacesPaths.pointToPoint,
  idPrefix: 'ppp',
  textBase: 'interfaces.ppp',
  defaults: true,
  applies: Object.fromEntries(
    Object.entries(linkApplies).map(([key, holds]) => [
      key,
      (draft: { type: string }) => holds(draft.type),
    ])
  ),
})
const { assigned, hasPassword, remove } = usePppRecord(() => props.id, form)

const type = computed(() => form.draft?.type ?? '')
const required = (key: LinkField) => linkRequires(type.value, key, form.draft?.ondemand ?? false)

const types = LINK_TYPES.map((value) => ({ value, label: text.option('type', value) }))
const typeLabel = computed(() => types.find((option) => option.value === type.value)?.label ?? '')
const portOptions = computed(() => withChosen(form.options('ports'), form.draft?.ports ?? []))

// Each port's values follow it when the choice of ports changes; a port just
// chosen starts with `portDefaults`.
watch(
  () => form.draft?.ports,
  (ports, before) => {
    if (!ports || !before || ports === before) return
    for (const field of portFields) {
      const values = form.draft?.[field] ?? []
      const byPort = new Map(before.map((port, i) => [port, values[i] ?? '']))
      form.set(
        field,
        ports.map((port) => byPort.get(port) ?? portDefaults[field] ?? '')
      )
    }
  }
)

/**
 * The ports' values the user has edited, as `<field>/<port>`. Choosing a port
 * adds an empty value to each list, which the firewall's checks then see as a
 * change; like any other field, an empty one shows its message only once the
 * user has been at it or has tried to save, and its marker says it is required
 * until then. A port of the stored link shows it from the start.
 */
const edited = reactive(new Set<string>())
/** A port's message, which the firewall gives as `<field>.<i>`, by the port's place. */
function portError(field: PortField, i: number) {
  const port = form.draft?.ports[i] ?? ''
  const isStored = props.id !== undefined && (form.saved?.ports.includes(port) ?? false)
  const shown =
    isStored ||
    form.attempted ||
    (form.draft?.[field]?.[i] ?? '') !== '' ||
    edited.has(`${field}/${port}`)
  return shown ? (form.errors[`${field}.${i}`] as string | undefined) : undefined
}

/** A value of one port: the `i`th of the field's list. Its tab names the port. */
function portBinding(field: PortField, i: number) {
  const values = form.draft?.[field] ?? []
  return {
    id: form.id(`${field}-${i}`),
    label: text.label(field),
    help: (isTunnel(type.value) && tunnelText.help(field)) || text.help(field),
    error: portError(field, i),
    required: required(field),
    modelValue: values[i] ?? '',
    'onUpdate:modelValue': (value: string) => {
      edited.add(`${field}/${form.draft?.ports[i] ?? ''}`)
      const next = [...values]
      next[i] = value
      form.set(field, next)
    },
  }
}

/**
 * The panel of a port's parameters. The firewall's messages are on the port's own
 * values, `<field>.<i>`, which `form.panel` does not know.
 */
function parametersPanel(i: number) {
  const values = Object.fromEntries(
    portParameters.map((field) => [`${field}.${i}`, form.draft?.[field]?.[i] ?? ''])
  )
  return panelState(
    Object.keys(values),
    { values, errors: form.errors },
    // A port just chosen has none of them.
    (key) => values[key] !== ''
  )
}

const prefixes = prefixLengths.map((value) => ({ value, label: `/${value}` }))
/**
 * Each address beside its prefix length. A tunnel's remote address is the
 * server it dials, without one: its stored value stays as it is.
 */
const addresses = computed<{ address: PortField; prefix?: PortField }[]>(() => [
  { address: 'localip', prefix: 'subnet' },
  { address: 'gateway', prefix: isTunnel(type.value) ? undefined : 'remotenet' },
])

/** A tab per port chosen, titled with the port's name: WAN rather than vtnet0. */
const ports = computed(() =>
  (form.draft?.ports ?? []).map((port, i) => ({
    port,
    i,
    title: portOptions.value.find((option) => option.value === port)?.label ?? port,
  }))
)
const portTabs = computed(() => ports.value.map(({ port, title }) => ({ id: port, title })))
/** The addresses that hold typed text that is no address, as `<field>/<port>`: Save waits. */
const holding = reactive(new Set<string>())
function onHolding(field: PortField, port: string, held: boolean) {
  if (held) holding.add(`${field}/${port}`)
  else holding.delete(`${field}/${port}`)
}
// A port taken away takes its fields' text with it.
watch(
  () => form.draft?.ports ?? [],
  (ports) => {
    for (const key of holding) {
      if (!ports.includes(key.slice(key.indexOf('/') + 1))) holding.delete(key)
    }
  }
)
/** A tab whose fields show a message, or hold text that is no address, is marked. */
const invalidPorts = computed(() =>
  ports.value
    .filter(
      ({ port, i }) =>
        portFields.some((field) => portError(field, i) !== undefined) ||
        portFields.some((field) => holding.has(`${field}/${port}`))
    )
    .map(({ port }) => port)
)

const flags = ['vjcomp', 'tcpmssfix', 'shortseq', 'acfcomp', 'protocomp'] as const
</script>

<template>
  <FormDrawer v-bind="form.drawer">
    <SectionCard>
      <RecordHeading
        v-if="id"
        :name="id"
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
      <InterfacesField
        v-bind="form.interfaces('ports')"
        :options="portOptions"
        required
      />
      <TextField v-bind="form.text('descr')" />
    </SectionCard>

    <SectionCard :title="text.section('connection')">
      <TextField
        v-bind="form.text('username')"
        required
      />
      <TextField
        v-bind="form.text('password')"
        type="password"
        :required="!hasPassword"
        :placeholder="hasPassword ? t('interfaces.ppp.keep_password') : undefined"
      />
      <template v-if="form.applies('provider')">
        <TextField v-bind="form.text('provider')" />
        <TextField v-bind="form.text('hostuniq')" />
      </template>
    </SectionCard>

    <SectionCard
      v-if="ports.length > 0"
      :title="text.section('links')"
    >
      <DrawerTabs
        :id-prefix="form.id('links')"
        :tabs="portTabs"
        :invalid="invalidPorts"
      >
        <template
          v-for="{ port, i } in ports"
          :key="port"
          #[port]
        >
          <div
            v-for="{ address, prefix } in addresses"
            :key="address"
            class="d-flex ga-4"
          >
            <IpField
              v-bind="portBinding(address, i)"
              class="flex-grow-1"
              :ipv6="false"
              @update:invalid="onHolding(address, port, $event)"
            />
            <SelectField
              v-if="prefix"
              v-bind="portBinding(prefix, i)"
              :options="prefixes"
              width="8rem"
            />
          </div>
          <AdvancedPanel
            v-bind="parametersPanel(i)"
            :title="text.section('parameters')"
          >
            <TextField
              v-for="field in portParameters"
              :key="field"
              v-bind="portBinding(field, i)"
              inputmode="numeric"
            />
          </AdvancedPanel>
        </template>
      </DrawerTabs>
    </SectionCard>

    <SectionCard
      collapsible
      v-bind="form.panel('ondemand', 'idletimeout', ...flags)"
      :title="text.section('advanced')"
    >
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
    </SectionCard>

    <PppRemoval
      v-if="id"
      :id="id"
      :element-id="form.id('danger')"
      :assigned="assigned"
      @confirm="remove(id)"
    />
  </FormDrawer>
</template>
