import type { ModelField } from '@/lib/model/wire'

// The fields of IPsec's settings ("Mobile & Advanced Settings"), in the order
// of upstream's form XML (controllers/OPNsense/IPsec/forms/settings.xml). Keys
// are the model's below its `ipsec` node (models/OPNsense/IPsec/IPsec.xml);
// labels and help texts are upstream's, in the catalog under
// `vpn.ipsec_settings.fields.<key>`. Upstream has a tab per group and marks
// nothing advanced: here, what is deprecated or strongSwan tuning is.

/** strongSwan's log subsystems (charon.syslog.daemon.*), each a log level. */
const logSubsystems = [
  'app',
  'asn',
  'cfg',
  'chd',
  'dmn',
  'enc',
  'esp',
  'ike',
  'imc',
  'imv',
  'job',
  'knl',
  'lib',
  'mgr',
  'net',
  'pts',
  'tls',
  'tnc',
] as const

const logLevels: ModelField[] = logSubsystems.map((name) => ({
  key: `charon.syslog.daemon.${name}`,
  kind: 'select',
}))
export const logLevelKeys = logLevels.map((field) => field.key)

/** settings.xml. Where each is on the page is up to `SettingsView.vue`. */
export const settingsFields: readonly ModelField[] = [
  { key: 'general.preferred_oldsa', kind: 'check' },
  { key: 'general.disablevpnrules', kind: 'check' },
  { key: 'general.passthrough_networks', kind: 'tags' },
  { key: 'general.user_source', kind: 'multi' },
  { key: 'general.local_group', kind: 'select' },
  { key: 'charon.plugins.eap-radius.servers', kind: 'multi' },
  { key: 'charon.plugins.eap-radius.accounting', kind: 'check' },
  { key: 'charon.plugins.eap-radius.class_group', kind: 'check' },
  { key: 'charon.plugins.xauth-pam.pam_service', kind: 'text' },
  { key: 'charon.plugins.xauth-pam.session', kind: 'check' },
  { key: 'charon.plugins.xauth-pam.trim_email', kind: 'check' },
  { key: 'charon.max_ikev1_exchanges', kind: 'number' },
  { key: 'charon.ignore_acquire_ts', kind: 'check' },
  { key: 'charon.threads', kind: 'number' },
  { key: 'charon.ikesa_table_size', kind: 'number' },
  { key: 'charon.ikesa_table_segments', kind: 'number' },
  { key: 'charon.init_limit_half_open', kind: 'number' },
  { key: 'charon.make_before_break', kind: 'check' },
  { key: 'charon.install_routes', kind: 'check' },
  { key: 'charon.cisco_unity', kind: 'check' },
  { key: 'charon.reqid_base', kind: 'number' },
  { key: 'charon.retry_initiate_interval', kind: 'number' },
  { key: 'charon.retransmit_tries', kind: 'number' },
  // NumericFields: decimals are allowed, so no numeric keyboard.
  { key: 'charon.retransmit_timeout', kind: 'text' },
  { key: 'charon.retransmit_base', kind: 'text' },
  { key: 'charon.retransmit_jitter', kind: 'number' },
  { key: 'charon.retransmit_limit', kind: 'number' },
  { key: 'charon.syslog.daemon.ike_name', kind: 'check' },
  { key: 'charon.syslog.daemon.log_level', kind: 'check' },
  ...logLevels,
  { key: 'charon.plugins.attr.subnet', kind: 'tags' },
  { key: 'charon.plugins.attr.dns', kind: 'tags' },
  { key: 'charon.plugins.attr.nbns', kind: 'tags' },
  { key: 'charon.plugins.attr.split-include', kind: 'tags' },
  { key: 'charon.plugins.attr.x_28674', kind: 'text' },
  { key: 'charon.plugins.attr.x_28675', kind: 'text' },
  { key: 'charon.plugins.attr.x_28672', kind: 'textarea' },
  { key: 'charon.plugins.attr.x_28673', kind: 'check' },
  { key: 'charon.plugins.attr.x_28679', kind: 'select' },
]
