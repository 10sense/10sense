import type { ModelField, ModelValues } from '@/lib/model/wire'

// The fields of the Monit settings form, in the order of upstream's form XML
// (controllers/OPNsense/Monit/forms/general.xml). Keys are the model's
// (models/OPNsense/Monit/Monit.xml); labels and help texts are upstream's, in
// the catalog under `services.monit.settings.fields.<key>`. The records'
// fields are in `models.ts`.

/** general.xml. Where each is on the page is up to `SettingsView.vue`. */
export const settingsFields: readonly ModelField[] = [
  { key: 'general.enabled', kind: 'check' },
  { key: 'general.interval', kind: 'number' },
  { key: 'general.startdelay', kind: 'number' },
  { key: 'general.mailserver', kind: 'tags' },
  { key: 'general.port', kind: 'number' },
  { key: 'general.username', kind: 'text' },
  { key: 'general.password', kind: 'password' },
  { key: 'general.ssl', kind: 'check' },
  { key: 'general.sslversion', kind: 'select' },
  { key: 'general.sslverify', kind: 'check' },
  { key: 'general.logfile', kind: 'text' },
  { key: 'general.statefile', kind: 'text' },
  { key: 'general.eventqueuePath', kind: 'text' },
  { key: 'general.eventqueueSlots', kind: 'number' },
  { key: 'general.httpdEnabled', kind: 'check' },
  { key: 'general.httpdUsername', kind: 'text' },
  { key: 'general.httpdPassword', kind: 'text' },
  { key: 'general.httpdPort', kind: 'number' },
  {
    key: 'general.httpdAllow',
    kind: 'tags',
    helpUrl: 'https://mmonit.com/monit/documentation/monit.html#Authentication',
  },
  { key: 'general.mmonitUrl', kind: 'text' },
  { key: 'general.mmonitTimeout', kind: 'number' },
  { key: 'general.mmonitRegisterCredentials', kind: 'check' },
]

/** The SSL version and verification apply to an SSL connection, as upstream. */
export const settingsHidden = (values: ModelValues): readonly string[] =>
  values['general.ssl'] === true ? [] : ['general.sslversion', 'general.sslverify']
