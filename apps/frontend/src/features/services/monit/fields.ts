import type { ModelValues } from '@/lib/modelForm'
import type { FieldGroup } from '../fieldGroups'

// The fields of the Monit settings form, in the order of upstream's form XML
// (controllers/OPNsense/Monit/forms/general.xml). Keys are the model's
// (models/OPNsense/Monit/Monit.xml); labels and help texts are upstream's, in
// the catalog under `services.monit.settings.fields.<key>`. The records'
// fields are in `models.ts`.

/** general.xml, a card per header. */
export const settingsGroups: readonly FieldGroup[] = [
  {
    id: 'general',
    fields: [
      { key: 'general.enabled', kind: 'check' },
      { key: 'general.interval', kind: 'number' },
      { key: 'general.startdelay', kind: 'number' },
      { key: 'general.mailserver', kind: 'tags' },
      { key: 'general.port', kind: 'number' },
      { key: 'general.username', kind: 'text' },
      { key: 'general.password', kind: 'password' },
      { key: 'general.ssl', kind: 'check' },
      { key: 'general.sslversion', kind: 'select', advanced: true },
      { key: 'general.sslverify', kind: 'check', advanced: true },
      { key: 'general.logfile', kind: 'text', advanced: true },
      { key: 'general.statefile', kind: 'text', advanced: true },
      { key: 'general.eventqueuePath', kind: 'text', advanced: true },
      { key: 'general.eventqueueSlots', kind: 'number', advanced: true },
    ],
  },
  {
    id: 'httpd',
    fields: [
      { key: 'general.httpdEnabled', kind: 'check', advanced: true },
      { key: 'general.httpdUsername', kind: 'text', advanced: true },
      { key: 'general.httpdPassword', kind: 'text', advanced: true },
      { key: 'general.httpdPort', kind: 'number', advanced: true },
      {
        key: 'general.httpdAllow',
        kind: 'tags',
        advanced: true,
        helpUrl: 'https://mmonit.com/monit/documentation/monit.html#Authentication',
      },
      { key: 'general.mmonitUrl', kind: 'text', advanced: true },
      { key: 'general.mmonitTimeout', kind: 'number', advanced: true },
      { key: 'general.mmonitRegisterCredentials', kind: 'check', advanced: true },
    ],
  },
]

/** The SSL version and verification apply to an SSL connection, as upstream. */
export const settingsHidden = (values: ModelValues): readonly string[] =>
  values['general.ssl'] === true ? [] : ['general.sslversion', 'general.sslverify']
