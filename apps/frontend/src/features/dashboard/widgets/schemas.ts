import type { Option } from '@shared/zod/common.dto'
import { loadCertificates, loadGateways, loadThermalSensors, type Gateway } from './data'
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
