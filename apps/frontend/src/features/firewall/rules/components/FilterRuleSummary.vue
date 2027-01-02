<script setup lang="ts">
import { computed } from 'vue'
import { useTranslation } from 'i18next-vue'
import { mdiArrowRight, mdiClose, mdiCloseCircle, mdiHistory, mdiPlay } from '@mdi/js'
import NetworkInterfaceLabel from '@/features/app/components/interfaces/NetworkInterfaceLabel.vue'
import { useFieldText } from '@/features/app/composables/useFieldText'
import { formatBytes, formatNumber } from '@/lib/format'
import { schemaFields } from '@/lib/model/schema'
import { selectorText } from '../../ruleList/selectors'
import { shownValue, type Rule } from '../../ruleList/ruleListSlices'
import { filterModel } from '../models'
import { useFilterRulesStore } from '../stores/filterRules'
import { isLegacyRule, unusualSettings, type SettingKey } from '../unusualSettings'

/**
 * What a filter rule does, on its card: a line with its action, interface,
 * version and protocol, and from where to where, in columns that line up with
 * the other cards'; then only the settings that are not as in a new rule, and
 * in inspect mode its statistics.
 */
const props = defineProps<{ rule: Rule }>()

const store = useFilterRulesStore()
const { t } = useTranslation()
const { label } = useFieldText('firewall.rules')

/** The fields that are on or off. */
const flags = new Set(
  schemaFields(filterModel).flatMap(({ key, kind }) => (kind === 'check' ? [key] : []))
)

const inverted = (key: string) => props.rule.fields[key] === '1'
const not = (text: string, invert: string) => (inverted(invert) ? `! ${text}` : text)

const action = computed(() => {
  const text = shownValue(props.rule, 'action')
  if (!text) return null
  switch (props.rule.fields.action) {
    case 'block':
      return { text, icon: mdiClose, color: 'error' }
    case 'reject':
      return { text, icon: mdiCloseCircle, color: 'error' }
    default:
      return { text, icon: mdiPlay, color: 'success' }
  }
})

/** The interfaces of a field by name, `!` before inverted ones; none is any. */
const interfacesOf = (key: string, invert: string) =>
  shownValue(props.rule, key)
    .split(',')
    .filter(Boolean)
    .map((name) => not(name.trim(), invert))
const interfaces = computed(() => interfacesOf('interface', 'interfacenot'))

/** The version, and the protocol if the rule is for one. */
const traffic = computed(() => {
  const { ipprotocol = '', protocol = '' } = props.rule.fields
  // The firewall's own label for both versions is "any", or none.
  const version = ['', 'inet46'].includes(ipprotocol)
    ? t('firewall.rules.both_versions')
    : shownValue(props.rule, 'ipprotocol')
  return ['', 'any'].includes(protocol)
    ? version
    : t('firewall.rules.version_protocol', {
        version,
        protocol: shownValue(props.rule, 'protocol'),
      })
})

const network = (key: 'source' | 'destination') => {
  const value = props.rule.fields[`${key}_net`] ?? ''
  const text =
    value === '' || value === 'any'
      ? t('firewall.rules.any')
      : selectorText(store.networks.data, value)
  return not(text, `${key}_not`)
}
const port = (key: string) => {
  const value = props.rule.fields[key] ?? ''
  return value === '' || value === 'any' ? '' : selectorText(store.ports.data, value)
}
const destination = computed(() => {
  const name = network('destination')
  const shownPort = port('destination_port')
  return shownPort ? t('firewall.rules.network_port', { network: name, port: shownPort }) : name
})

function settingText(key: SettingKey) {
  if (key === 'source_port') return port(key)
  if (key === 'received-on') return interfacesOf(key, 'received-on-not').join(', ')
  if (flags.has(key)) return props.rule.fields[key] === '1' ? t('common.yes') : t('common.no')
  return shownValue(props.rule, key)
}
const settings = computed(() =>
  // Without the defaults the list says so instead of its rules.
  store.blank.data
    ? unusualSettings(props.rule, store.blank.data).map((key) => ({
        key,
        text: t('firewall.rules.setting', { name: label(key), value: settingText(key) }),
      }))
    : []
)

/** The statistics that are not zero. */
const statistics = computed(() => {
  const { stats } = props.rule
  if (!stats) return []
  return (['states', 'evaluations', 'packets', 'bytes'] as const)
    .filter((key) => stats[key] > 0)
    .map((key) => ({
      key,
      text: t(`firewall.rules.statistics.${key}`, {
        count: stats[key],
        shown: key === 'bytes' ? formatBytes(stats[key]) : formatNumber(stats[key]),
      }),
    }))
})
</script>

<template>
  <v-row
    density="compact"
    class="align-center text-body-medium"
  >
    <v-col
      cols="6"
      lg="2"
      xl="1"
    >
      <template v-if="action">
        <span class="d-sr-only">{{ label('action') }}</span>
        <v-status-chip
          :color="rule.enabled ? action.color : undefined"
          :prepend-icon="action.icon"
          >{{ action.text }}</v-status-chip
        >
      </template>
    </v-col>
    <v-col
      cols="6"
      lg="2"
      class="d-flex flex-wrap ga-1"
    >
      <span class="d-sr-only">{{ label('interface') }}</span>
      <NetworkInterfaceLabel
        v-for="name in interfaces"
        :key="name"
        :name="name"
      />
      <template v-if="interfaces.length === 0">{{ $t('firewall.rules.any') }}</template>
    </v-col>
    <v-col
      cols="12"
      lg="2"
    >
      <span class="d-sr-only">{{ label('protocol') }}</span>
      {{ traffic }}
    </v-col>
    <v-col
      cols="12"
      lg="3"
      class="text-break"
    >
      <span class="d-sr-only">{{ label('source_net') }}</span>
      {{ network('source') }}
    </v-col>
    <v-col
      cols="12"
      lg="3"
      xl="4"
      class="d-flex align-center ga-2"
    >
      <v-icon
        :icon="mdiArrowRight"
        size="small"
        aria-hidden="true"
      />
      <span class="d-sr-only">{{ label('destination_net') }}</span>
      <span class="text-break">{{ destination }}</span>
    </v-col>
  </v-row>
  <div
    v-if="settings.length > 0 || isLegacyRule(rule)"
    class="d-flex flex-wrap ga-2 mt-1"
  >
    <v-status-chip
      v-if="isLegacyRule(rule)"
      :prepend-icon="mdiHistory"
      variant="outlined"
      >{{ $t('firewall.rules.legacy') }}</v-status-chip
    >
    <v-status-chip
      v-for="{ key, text } in settings"
      :key="key"
      :color="rule.enabled ? 'warning' : undefined"
      :title="text"
      variant="outlined"
      ><span class="text-truncate">{{ text }}</span></v-status-chip
    >
  </div>
  <div
    v-if="statistics.length > 0"
    class="d-flex flex-wrap ga-4 mt-1 text-body-small"
  >
    <span
      v-for="stat in statistics"
      :key="stat.key"
      >{{ stat.text }}</span
    >
  </div>
</template>
