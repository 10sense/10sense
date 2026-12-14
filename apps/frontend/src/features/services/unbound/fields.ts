import type { ModelField } from '@/lib/modelForm'

// The fields of the Unbound settings forms, in the order of upstream's form XML
// (controllers/OPNsense/Unbound/forms). Keys are the model's
// (models/OPNsense/Unbound/Unbound.xml); labels and help texts are upstream's,
// in the catalog under `services.unbound.<form>.fields.<key>`. The records'
// fields are in `models.ts`.
//
// Upstream note: older releases have a SafeSearch switch (`general.safesearch`),
// newer ones a choice of providers (`general.safesearch_providers`).

/** acl.xml: the action for the networks no access list names. */
export const defaultAclFields: readonly ModelField[] = [
  { key: 'acls.default_action', kind: 'select' },
]

/** forwarding.xml */
export const forwardingFields: readonly ModelField[] = [
  { key: 'forwarding.enabled', kind: 'check' },
]

/**
 * Fields of a card under a subheading, `services.unbound.settings.groups.<id>`.
 * `main` has none and comes first.
 */
export interface SettingsGroup {
  id: 'main' | 'dhcp' | 'ipv6'
  fields: readonly ModelField[]
}

/** A card of the Settings tab; its legend is `services.unbound.settings.sections.<id>`. */
export interface SettingsSection {
  id: 'general' | 'advanced' | 'serve_expired' | 'logging' | 'cache'
  groups: readonly SettingsGroup[]
}

const main = (fields: readonly ModelField[]): SettingsGroup[] => [{ id: 'main', fields }]

/** general.xml, then advanced.xml (all of it advanced), as one tab. */
export const settingsSections: readonly SettingsSection[] = [
  {
    id: 'general',
    groups: [
      {
        id: 'main',
        fields: [
          { key: 'general.enabled', kind: 'check' },
          { key: 'general.port', kind: 'number' },
          { key: 'general.active_interface', kind: 'interfaces' },
          { key: 'general.outgoing_interface', kind: 'interfaces', advanced: true },
          { key: 'general.dnssec', kind: 'check' },
          { key: 'general.noregrecords', kind: 'check' },
          { key: 'general.txtsupport', kind: 'check' },
          { key: 'general.cacheflush', kind: 'check' },
          { key: 'general.safesearch', kind: 'check', optional: true },
          { key: 'general.safesearch_providers', kind: 'multi', optional: true },
          { key: 'general.local_zone_type', kind: 'select' },
          { key: 'general.enable_wpad', kind: 'check', advanced: true },
        ],
      },
      {
        id: 'dhcp',
        fields: [
          { key: 'general.regdhcp', kind: 'check' },
          { key: 'general.regdhcpdomain', kind: 'text' },
          { key: 'general.regdhcpstatic', kind: 'check' },
        ],
      },
      {
        id: 'ipv6',
        fields: [
          { key: 'general.dns64', kind: 'check' },
          { key: 'general.dns64prefix', kind: 'text' },
          { key: 'general.noarecords', kind: 'check' },
          { key: 'general.noreglladdr6', kind: 'check' },
        ],
      },
    ],
  },
  {
    id: 'advanced',
    groups: main([
      { key: 'advanced.hideidentity', kind: 'check', advanced: true },
      { key: 'advanced.hideversion', kind: 'check', advanced: true },
      { key: 'advanced.prefetchkey', kind: 'check', advanced: true },
      { key: 'advanced.dnssecstripped', kind: 'check', advanced: true },
      { key: 'advanced.belownxdomain', kind: 'check', advanced: true },
      { key: 'advanced.aggressivensec', kind: 'check', advanced: true },
      { key: 'advanced.qnameminstrict', kind: 'check', advanced: true },
      { key: 'advanced.outgoingnumtcp', kind: 'number', advanced: true },
      { key: 'advanced.incomingnumtcp', kind: 'number', advanced: true },
      { key: 'advanced.numqueriesperthread', kind: 'number', advanced: true },
      { key: 'advanced.outgoingrange', kind: 'number', advanced: true },
      { key: 'advanced.jostletimeout', kind: 'number', advanced: true },
      { key: 'advanced.discardtimeout', kind: 'number', advanced: true },
      { key: 'advanced.privatedomain', kind: 'tags', advanced: true },
      { key: 'advanced.privateaddress', kind: 'tags', advanced: true },
      { key: 'advanced.insecuredomain', kind: 'tags', advanced: true },
    ]),
  },
  {
    id: 'serve_expired',
    groups: main([
      { key: 'advanced.serveexpired', kind: 'check', advanced: true },
      { key: 'advanced.serveexpiredreplyttl', kind: 'number', advanced: true },
      { key: 'advanced.serveexpiredttl', kind: 'number', advanced: true },
      { key: 'advanced.serveexpiredttlreset', kind: 'check', advanced: true },
      { key: 'advanced.serveexpiredclienttimeout', kind: 'number', advanced: true },
    ]),
  },
  {
    id: 'logging',
    groups: main([
      { key: 'advanced.extendedstatistics', kind: 'check', advanced: true },
      { key: 'advanced.logqueries', kind: 'check', advanced: true },
      { key: 'advanced.logreplies', kind: 'check', advanced: true },
      { key: 'advanced.logtagqueryreply', kind: 'check', advanced: true },
      { key: 'advanced.loglocalactions', kind: 'check', advanced: true },
      { key: 'advanced.logservfail', kind: 'check', advanced: true },
      { key: 'advanced.logverbosity', kind: 'select', advanced: true },
      { key: 'advanced.valloglevel', kind: 'select', advanced: true },
    ]),
  },
  {
    id: 'cache',
    groups: main([
      { key: 'advanced.prefetch', kind: 'check', advanced: true },
      { key: 'advanced.unwantedreplythreshold', kind: 'number', advanced: true },
      { key: 'advanced.msgcachesize', kind: 'text', advanced: true },
      { key: 'advanced.rrsetcachesize', kind: 'text', advanced: true },
      { key: 'advanced.cachemaxttl', kind: 'number', advanced: true },
      { key: 'advanced.cachemaxnegativettl', kind: 'number', advanced: true },
      { key: 'advanced.cacheminttl', kind: 'number', advanced: true },
      { key: 'advanced.infrahostttl', kind: 'number', advanced: true },
      { key: 'advanced.infrakeepprobing', kind: 'check', advanced: true },
      { key: 'advanced.infracachenumhosts', kind: 'number', advanced: true },
    ]),
  },
]

/** All fields of a card. */
export const sectionFields = (section: SettingsSection) =>
  section.groups.flatMap((group) => group.fields)

export const settingsFields: readonly ModelField[] = settingsSections.flatMap(sectionFields)
