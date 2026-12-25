import type { ModelRules } from '@shared/api/modelRules'
import type { ModelField } from '@/lib/model/wire'

/**
 * Client export's form (controllers/OPNsense/OpenVPN/forms/export_options.xml),
 * in its order. `server` and `template` choose what to export; the rest are the
 * presets that upstream saves per server (models/OPNsense/OpenVPN/Export.xml),
 * but for the PKCS #12 password, which is never saved, and its confirmation,
 * which only the form has.
 */
export const exportFields: readonly ModelField[] = [
  { key: 'server', kind: 'select' },
  { key: 'template', kind: 'select' },
  { key: 'hostname', kind: 'tags' },
  { key: 'local_port', kind: 'number' },
  { key: 'random_local_port', kind: 'check' },
  { key: 'p12_password', kind: 'password' },
  { key: 'p12_password_confirm', kind: 'password' },
  { key: 'validate_server_cn', kind: 'check' },
  { key: 'cryptoapi', kind: 'check' },
  { key: 'auth_nocache', kind: 'check' },
  { key: 'static_challenge', kind: 'check' },
  { key: 'plain_config', kind: 'textarea' },
]

/** The presets an export type may not take: shown as its `supportedOptions` say. */
export const templateOptions: readonly string[] = [
  'random_local_port',
  'p12_password',
  'cryptoapi',
  'auth_nocache',
  'static_challenge',
  'plain_config',
]

/**
 * Export.xml's checks. The model has no `set` endpoint, so no rules are
 * generated. `local_port` is required here but not upstream: an empty port
 * overrides the server's, and the file then names no port to connect to.
 */
export const exportRules: ModelRules = {
  server: { required: true },
  template: { required: true },
  hostname: { type: 'HostnameField', required: true, options: { AsList: 'Y' } },
  local_port: { type: 'PortField', required: true },
}
