import type { FieldGroup, ModelField } from '@/lib/modelForm'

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
  advanced: true,
}))

/** settings.xml, a card per tab, and per header within a tab. */
export const settingsGroups: readonly FieldGroup[] = [
  {
    id: 'general',
    fields: [
      { key: 'general.preferred_oldsa', kind: 'check' },
      { key: 'general.disablevpnrules', kind: 'check' },
      { key: 'general.passthrough_networks', kind: 'tags' },
      { key: 'general.user_source', kind: 'multi', advanced: true },
      { key: 'general.local_group', kind: 'select', advanced: true },
    ],
  },
  {
    id: 'eap_radius',
    fields: [
      { key: 'charon.plugins.eap-radius.servers', kind: 'multi' },
      { key: 'charon.plugins.eap-radius.accounting', kind: 'check' },
      { key: 'charon.plugins.eap-radius.class_group', kind: 'check' },
    ],
  },
  {
    id: 'xauth_pam',
    fields: [
      { key: 'charon.plugins.xauth-pam.pam_service', kind: 'text', advanced: true },
      { key: 'charon.plugins.xauth-pam.session', kind: 'check', advanced: true },
      { key: 'charon.plugins.xauth-pam.trim_email', kind: 'check', advanced: true },
    ],
  },
  {
    id: 'charon',
    fields: [
      { key: 'charon.max_ikev1_exchanges', kind: 'number', advanced: true },
      { key: 'charon.ignore_acquire_ts', kind: 'check', advanced: true },
      { key: 'charon.threads', kind: 'number', advanced: true },
      { key: 'charon.ikesa_table_size', kind: 'number', advanced: true },
      { key: 'charon.ikesa_table_segments', kind: 'number', advanced: true },
      { key: 'charon.init_limit_half_open', kind: 'number', advanced: true },
      { key: 'charon.make_before_break', kind: 'check' },
      { key: 'charon.install_routes', kind: 'check' },
      { key: 'charon.cisco_unity', kind: 'check', advanced: true },
      { key: 'charon.reqid_base', kind: 'number', advanced: true },
      { key: 'charon.retry_initiate_interval', kind: 'number' },
    ],
  },
  {
    id: 'retransmission',
    fields: [
      { key: 'charon.retransmit_tries', kind: 'number', advanced: true },
      // NumericFields: decimals are allowed, so no numeric keyboard.
      { key: 'charon.retransmit_timeout', kind: 'text', advanced: true },
      { key: 'charon.retransmit_base', kind: 'text', advanced: true },
      { key: 'charon.retransmit_jitter', kind: 'number', advanced: true },
      { key: 'charon.retransmit_limit', kind: 'number', advanced: true },
    ],
  },
  {
    id: 'syslog',
    fields: [
      { key: 'charon.syslog.daemon.ike_name', kind: 'check' },
      { key: 'charon.syslog.daemon.log_level', kind: 'check' },
    ],
  },
  { id: 'log_levels', fields: logLevels },
  {
    id: 'attr',
    fields: [
      { key: 'charon.plugins.attr.subnet', kind: 'tags' },
      { key: 'charon.plugins.attr.dns', kind: 'tags' },
      { key: 'charon.plugins.attr.nbns', kind: 'tags' },
    ],
  },
  {
    id: 'cisco_unity',
    fields: [
      { key: 'charon.plugins.attr.split-include', kind: 'tags', advanced: true },
      { key: 'charon.plugins.attr.x_28674', kind: 'text', advanced: true },
      { key: 'charon.plugins.attr.x_28675', kind: 'text', advanced: true },
      { key: 'charon.plugins.attr.x_28672', kind: 'textarea', advanced: true },
      { key: 'charon.plugins.attr.x_28673', kind: 'check', advanced: true },
      { key: 'charon.plugins.attr.x_28679', kind: 'select', advanced: true },
    ],
  },
]
