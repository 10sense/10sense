import { bool, defineModel, option, options, text } from '@/lib/modelSchema'

/**
 * An authentication server, as the plugin's `auth_servers` gives it (see
 * AuthServers.php): the legacy system_authservers.php's form, with the group
 * synchronisation under the same names for every type. Which of these a type
 * has is `appliesTo` in ServerDetail. The fields a connector adds on top
 * (`AuthServerField`) are not here: the plugin lists them with each type.
 *
 * A secret reads back empty: an empty one on a save keeps the old.
 */
export const serverModel = defineModel({
  type: option(),
  name: text(),
  host: text(),
  // LDAP, also with a one time password
  ldap_port: text(),
  ldap_urltype: option(),
  ldap_protver: option(),
  ldap_binddn: text(),
  ldap_bindpw: text(),
  ldap_scope: option(),
  ldap_basedn: text(),
  ldap_authcn: text(),
  ldap_extended_query: text(),
  ldap_attr_user: text(),
  ldap_read_properties: bool(),
  ldap_attr_memberof: text(),
  // RADIUS
  radius_secret: text(),
  radius_srvcs: option(),
  radius_auth_port: text(),
  radius_acct_port: text(),
  radius_timeout: text(),
  radius_stationid: text(),
  // Both
  sync_memberof: bool(),
  sync_memberof_constraint: bool(),
  sync_memberof_groups: options(),
  sync_default_groups: options(),
  sync_create_local_users: bool(),
})

export const ldapTypes: readonly string[] = ['ldap', 'ldap-totp']

/** Where each field of the model applies. The others are not shown, checked or sent. */
export const appliesTo: Record<keyof typeof serverModel, (type: string) => boolean> = (() => {
  const ldap = (type: string) => ldapTypes.includes(type)
  const radius = (type: string) => type === 'radius'
  const synced = (type: string) => ldap(type) || radius(type)
  return {
    type: () => true,
    name: () => true,
    host: synced,
    ldap_port: ldap,
    ldap_urltype: ldap,
    ldap_protver: ldap,
    ldap_binddn: ldap,
    ldap_bindpw: ldap,
    ldap_scope: ldap,
    ldap_basedn: ldap,
    ldap_authcn: ldap,
    ldap_extended_query: ldap,
    ldap_attr_user: ldap,
    ldap_read_properties: ldap,
    ldap_attr_memberof: ldap,
    radius_secret: radius,
    radius_srvcs: radius,
    radius_auth_port: radius,
    radius_acct_port: (type) => radius(type),
    radius_timeout: radius,
    radius_stationid: radius,
    sync_memberof: synced,
    sync_memberof_constraint: ldap,
    sync_memberof_groups: synced,
    sync_default_groups: synced,
    sync_create_local_users: synced,
  }
})()

/** What a new server starts with: the legacy form's. */
export const serverDefaults = {
  type: 'ldap',
  ldap_port: '389',
  ldap_urltype: 'TCP - Standard',
  ldap_protver: '3',
  ldap_scope: 'subtree',
  ldap_attr_user: 'cn',
  radius_srvcs: 'both',
  radius_auth_port: '1812',
  radius_acct_port: '1813',
  sync_memberof_constraint: true,
} as const

/** The port that goes with each transport of LDAP. */
export const ldapPorts: Record<string, string> = {
  'TCP - Standard': '389',
  StartTLS: '389',
  'SSL - Encrypted': '636',
}

/** The user naming attribute of the initial templates. */
export const ldapTemplates: Record<string, string> = {
  open: 'cn',
  edir: 'cn',
  msad: 'sAMAccountName',
}
