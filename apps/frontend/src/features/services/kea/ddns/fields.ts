import type { FieldGroup } from '../../fieldGroups'

// The DDNS agent's settings, under the headers of upstream's form XML
// (controllers/OPNsense/Kea/forms/ddnsSettings.xml). Keys are the model's
// (models/OPNsense/Kea/KeaDdns.xml); labels and help texts are upstream's, in
// the catalog under `services.kea.ddns.settings.fields.<key>`.
export const settingsGroups: readonly FieldGroup[] = [
  {
    id: 'service',
    fields: [
      { key: 'general.enabled', kind: 'check' },
      { key: 'general.manual_config', kind: 'check', advanced: true },
    ],
  },
  {
    id: 'general',
    fields: [
      { key: 'general.server_ip', kind: 'text' },
      { key: 'general.server_port', kind: 'text' },
    ],
  },
]

export const settingsFields = settingsGroups.flatMap((group) => group.fields)
