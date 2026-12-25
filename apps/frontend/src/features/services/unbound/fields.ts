import type { ModelField } from '@/lib/model/wire'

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

/** general.xml, then advanced.xml, as one tab. Where each is on the page is up to `SettingsView.vue`. */
export const settingsFields: readonly ModelField[] = [
  { key: 'general.enabled', kind: 'check' },
  { key: 'general.port', kind: 'number' },
  { key: 'general.active_interface', kind: 'interfaces' },
  { key: 'general.outgoing_interface', kind: 'interfaces' },
  { key: 'general.dnssec', kind: 'check' },
  { key: 'general.noregrecords', kind: 'check' },
  { key: 'general.txtsupport', kind: 'check' },
  { key: 'general.cacheflush', kind: 'check' },
  { key: 'general.safesearch', kind: 'check', optional: true },
  { key: 'general.safesearch_providers', kind: 'multi', optional: true },
  { key: 'general.local_zone_type', kind: 'select' },
  { key: 'general.enable_wpad', kind: 'check' },
  { key: 'general.regdhcp', kind: 'check' },
  { key: 'general.regdhcpdomain', kind: 'text' },
  { key: 'general.regdhcpstatic', kind: 'check' },
  { key: 'general.dns64', kind: 'check' },
  { key: 'general.dns64prefix', kind: 'text' },
  { key: 'general.noarecords', kind: 'check' },
  { key: 'general.noreglladdr6', kind: 'check' },
  { key: 'advanced.hideidentity', kind: 'check' },
  { key: 'advanced.hideversion', kind: 'check' },
  { key: 'advanced.prefetchkey', kind: 'check' },
  { key: 'advanced.dnssecstripped', kind: 'check' },
  { key: 'advanced.belownxdomain', kind: 'check' },
  { key: 'advanced.aggressivensec', kind: 'check' },
  { key: 'advanced.qnameminstrict', kind: 'check' },
  { key: 'advanced.outgoingnumtcp', kind: 'number' },
  { key: 'advanced.incomingnumtcp', kind: 'number' },
  { key: 'advanced.numqueriesperthread', kind: 'number' },
  { key: 'advanced.outgoingrange', kind: 'number' },
  { key: 'advanced.jostletimeout', kind: 'number' },
  { key: 'advanced.discardtimeout', kind: 'number' },
  { key: 'advanced.privatedomain', kind: 'tags' },
  { key: 'advanced.privateaddress', kind: 'tags' },
  { key: 'advanced.insecuredomain', kind: 'tags' },
  { key: 'advanced.serveexpired', kind: 'check' },
  { key: 'advanced.serveexpiredreplyttl', kind: 'number' },
  { key: 'advanced.serveexpiredttl', kind: 'number' },
  { key: 'advanced.serveexpiredttlreset', kind: 'check' },
  { key: 'advanced.serveexpiredclienttimeout', kind: 'number' },
  { key: 'advanced.extendedstatistics', kind: 'check' },
  { key: 'advanced.logqueries', kind: 'check' },
  { key: 'advanced.logreplies', kind: 'check' },
  { key: 'advanced.logtagqueryreply', kind: 'check' },
  { key: 'advanced.loglocalactions', kind: 'check' },
  { key: 'advanced.logservfail', kind: 'check' },
  { key: 'advanced.logverbosity', kind: 'select' },
  { key: 'advanced.valloglevel', kind: 'select' },
  { key: 'advanced.prefetch', kind: 'check' },
  { key: 'advanced.unwantedreplythreshold', kind: 'number' },
  { key: 'advanced.msgcachesize', kind: 'text' },
  { key: 'advanced.rrsetcachesize', kind: 'text' },
  { key: 'advanced.cachemaxttl', kind: 'number' },
  { key: 'advanced.cachemaxnegativettl', kind: 'number' },
  { key: 'advanced.cacheminttl', kind: 'number' },
  { key: 'advanced.infrahostttl', kind: 'number' },
  { key: 'advanced.infrakeepprobing', kind: 'check' },
  { key: 'advanced.infracachenumhosts', kind: 'number' },
]
