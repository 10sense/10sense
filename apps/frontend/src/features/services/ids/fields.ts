import type { ModelField, ModelValues } from '@/lib/model/wire'

// The fields of the intrusion detection settings form, in the order of
// upstream's form XML (controllers/OPNsense/IDS/forms/generalSettings.xml). Keys
// are the model's (models/OPNsense/IDS/IDS.xml); labels and help texts are
// upstream's, in the catalog under `services.intrusion_detection.settings.fields.<key>`.
// The records' fields are in `models.ts`.

/** generalSettings.xml. Where each is on the page is up to `SettingsView.vue`. */
export const settingsFields: readonly ModelField[] = [
  { key: 'general.enabled', kind: 'check' },
  { key: 'general.mode', kind: 'select' },
  { key: 'general.promisc', kind: 'check' },
  { key: 'general.interfaces', kind: 'interfaces' },
  { key: 'general.divert_listeners', kind: 'number' },
  { key: 'general.MPMAlgo', kind: 'select' },
  { key: 'general.detect.Profile', kind: 'select' },
  { key: 'general.detect.toclient_groups', kind: 'number' },
  { key: 'general.detect.toserver_groups', kind: 'number' },
  { key: 'general.homenet', kind: 'tags' },
  { key: 'general.defaultPacketSize', kind: 'number' },
  { key: 'general.syslog', kind: 'check' },
  { key: 'general.syslog_eve', kind: 'check' },
  { key: 'general.verbosity', kind: 'select' },
  { key: 'general.AlertLogrotate', kind: 'select' },
  { key: 'general.AlertSaveLogs', kind: 'number' },
  { key: 'general.LogPayload', kind: 'check' },
  { key: 'general.eveLog.http.enable', kind: 'check' },
  { key: 'general.eveLog.http.extended', kind: 'check' },
  { key: 'general.eveLog.http.dumpAllHeaders', kind: 'select' },
  { key: 'general.eveLog.tls.enable', kind: 'check' },
  { key: 'general.eveLog.tls.extended', kind: 'check' },
  { key: 'general.eveLog.tls.sessionResumption', kind: 'check' },
  { key: 'general.eveLog.tls.custom', kind: 'choices' },
  { key: 'general.eveLog.quic.enable', kind: 'check' },
]

/**
 * The settings that do not apply to the values being edited, as upstream's
 * form: the interfaces and promiscuous mode go with PCAP and Netmap, the
 * listeners with Divert (`ids_mode_*`); the group sizes with the Custom
 * detect profile (`detect_custom`).
 */
export function settingsHidden(values: ModelValues): readonly string[] {
  const divert = values['general.mode'] === 'divert'
  return [
    ...(divert ? ['general.promisc', 'general.interfaces'] : ['general.divert_listeners']),
    ...(values['general.detect.Profile'] === 'custom'
      ? []
      : ['general.detect.toclient_groups', 'general.detect.toserver_groups']),
  ]
}
