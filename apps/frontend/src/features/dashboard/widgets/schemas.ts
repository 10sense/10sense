import { i18next } from '@shared/i18n'
import { severities } from '@/features/app/components/log/severities'
import { healthCategoryName } from '@/features/reporting/composables/useHealthCategory'
import { useHealthReportsStore } from '@/features/reporting/stores/healthReports'
import type { Option } from '@shared/zod/common.dto'
import {
  loadCertificates,
  loadGateways,
  loadInterfaceCounters,
  loadThermalSensors,
  type Gateway,
} from './data'
import { DEFAULT_LOG_SCOPE, logSources } from './logSources'
import type { WidgetOptions } from './options'

// The options of each widget type, after upstream's getWidgetOptions.

export const gatewayChoices = (gateways: Gateway[]): Option[] =>
  gateways.map(({ id, name }) => ({ value: id, label: name }))

/** Gateways.js: which gateways to show, all by default. */
export const gatewaysOptions = {
  gateways: {
    type: 'select_multiple',
    label: 'dashboard.gateways.options.gateways',
    choices: async () => gatewayChoices(await loadGateways()),
    default: (choices) => choices.map((choice) => choice.value),
  },
} satisfies WidgetOptions

/** KeaLeases.js and DnsmasqLeases.js: how many of the newest leases to show. */
export const leasesOptions = {
  leasesToShow: {
    type: 'select',
    label: 'dashboard.leases.options.count',
    choices: ['2', '5', '10', '20', '30', '40', '50'].map((value) => ({ value, label: value })),
    default: '2',
  },
} satisfies WidgetOptions

/** Certificates.js: authorities and certificates to leave out, by CN or description. */
export const certificatesOptions = {
  hiddenItems: {
    type: 'select_multiple',
    label: 'dashboard.certificates.options.hidden',
    choices: async () =>
      (await loadCertificates()).map(({ id, name, commonName, kind }) => ({
        value: id,
        label: kind === 'cert' ? commonName || name : name,
      })),
    default: [],
  },
} satisfies WidgetOptions

/** ThermalSensors.js: which sensors to show, all by default. */
export const thermalSensorsOptions = {
  sensors: {
    type: 'select_multiple',
    label: 'dashboard.thermal_sensors.options.sensors',
    choices: async () =>
      (await loadThermalSensors()).map(({ device, label }) => ({ value: device, label })),
    default: (choices) => choices.map((choice) => choice.value),
  },
} satisfies WidgetOptions

/** Cpu.js: its graphs. */
export const cpuGraphs = ['total', 'intr', 'user', 'sys'] as const
export type CpuGraph = (typeof cpuGraphs)[number]

/** Cpu.js: which graphs to show, the total by default. */
export const cpuOptions = {
  graphs: {
    type: 'select_multiple',
    label: 'dashboard.cpu.options.graphs',
    // Named when the dialog opens: the language is set by then.
    choices: async () =>
      cpuGraphs.map((value) => ({ value, label: i18next.t(`dashboard.cpu.graphs.${value}`) })),
    default: ['total'],
  },
} satisfies WidgetOptions

/** Traffic.js: the interfaces it shows by default. */
const TRAFFIC_DEFAULT = ['lan', 'wan']

/** Traffic.js: which interfaces to draw, LAN and WAN by default. */
export const trafficOptions = {
  interfaces: {
    type: 'select_multiple',
    label: 'dashboard.traffic_graph.options.interfaces',
    choices: async () =>
      (await loadInterfaceCounters()).map(({ id, name }) => ({ value: id, label: name })),
    default: (choices) =>
      choices.map(({ value }) => value).filter((id) => TRAFFIC_DEFAULT.includes(id)),
  },
} satisfies WidgetOptions

/** The firewall's health reports by category, in its order (`get_rrd_list`), read once. */
export async function healthSubjects() {
  const reports = useHealthReportsStore()
  if (!reports.isLoaded) await reports.list.load()
  // The slice keeps the failure to itself: without this there would seem to be no reports.
  if (!reports.isLoaded) throw new Error('Could not load the health reports')
  return Object.fromEntries(
    Object.entries(reports.subjects).filter(([, subjects]) => subjects.length > 0)
  )
}

/** HealthGraph.js: which report, how detailed, and how it is drawn. */
export const healthGraphOptions = {
  category: {
    type: 'select',
    label: 'dashboard.health_graph.options.category',
    choices: async () =>
      Object.keys(await healthSubjects()).map((value) => ({
        value,
        label: healthCategoryName((key) => i18next.t(key), value),
      })),
    default: (choices) => choices[0]?.value ?? '',
  },
  subject: {
    type: 'select_dependent',
    label: 'dashboard.health_graph.options.subject',
    dependsOn: 'category',
    choicesByValue: async () =>
      Object.fromEntries(
        Object.entries(await healthSubjects()).map(([category, subjects]) => [
          category,
          subjects.map(({ id, name }) => ({ value: id, label: name })),
        ])
      ),
  },
  granularity: {
    type: 'select',
    label: 'dashboard.health_graph.options.granularity',
    choices: async () =>
      (['minute', 'five_minutes', 'hour', 'day'] as const).map((name, i) => ({
        value: String(i),
        label: i18next.t(`reporting.health.graphs.granularity.${name}`),
      })),
    default: '0',
  },
  stacked: { type: 'checkbox', label: 'dashboard.health_graph.options.stacked', default: false },
  logarithmic: {
    type: 'checkbox',
    label: 'dashboard.health_graph.options.logarithmic',
    default: false,
  },
} satisfies WidgetOptions

/** Firewall.js: slices by rule in turn, or by what the rule does (pass, block, …). */
export const firewallOptions = {
  colorscheme: {
    type: 'select',
    label: 'dashboard.firewall.options.colorscheme',
    choices: async () =>
      (['contrast', 'semantic'] as const).map((value) => ({
        value,
        label: i18next.t(`dashboard.firewall.options.colorschemes.${value}`),
      })),
    default: 'contrast',
  },
} satisfies WidgetOptions

/** LiveLog.js: which log, from which severity, how many lines, and a search. */
export const liveLogOptions = {
  source: {
    type: 'select',
    label: 'dashboard.live_log.options.source',
    choices: async () =>
      logSources.map(({ scope }) => ({
        value: scope,
        label: i18next.t(`dashboard.live_log.sources.${scope}`),
      })),
    default: DEFAULT_LOG_SCOPE,
  },
  severity: {
    type: 'select',
    label: 'dashboard.live_log.options.severity',
    choices: severities.map((value) => ({ value, label: value })),
    default: 'Notice',
  },
  lineCount: {
    type: 'select',
    label: 'dashboard.live_log.options.line_count',
    choices: ['5', '10', '25', '50', '100'].map((value) => ({ value, label: value })),
    default: '25',
  },
  searchFilter: { type: 'text', label: 'dashboard.live_log.options.search_filter', default: '' },
} satisfies WidgetOptions

/** Notes.js: the note, as markdown. */
export const notesOptions = {
  note: { type: 'textarea', label: 'dashboard.notes.options.note', default: '' },
} satisfies WidgetOptions
