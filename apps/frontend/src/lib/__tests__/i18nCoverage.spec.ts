import { schemaFields } from '@/lib/modelSchema'
import * as unbound from '@/features/services/unbound/models'
import * as kea4 from '@/features/services/kea/dhcpv4/models'
import { describe, expect, it } from 'vitest'
import { i18next } from '@shared/i18n'
import { fieldKey, sectionLegendKey } from '@/features/app/composables/useFieldText'
import { sections, sectionKey } from '@/features/app/sections'
import { batchKey } from '@/store/slices'
import { ErrorCodeSchema } from '@shared/zod/multiadmin/instance.dto'
import { errorKey } from '@/lib/multiadminErrors'
import * as routing from '@/features/routing/models'
import * as nat from '@/features/firewall/nat/models'
import { filterModel } from '@/features/firewall/rules/models'
import { rangeModel, scheduleModel } from '@/features/firewall/schedules/models'
import {
  settingsSections as firewallSections,
  settingsTabs as firewallTabs,
  tabFields as firewallFields,
} from '@/features/firewall/settings/fields'
import * as shaper from '@/features/firewall/shaper/models'
import {
  defaultAclFields,
  forwardingFields,
  settingsFields,
} from '@/features/services/unbound/fields'
import { groupFields } from '@/lib/modelForm'
import { settingsGroups as kea4SettingsGroups } from '@/features/services/kea/dhcpv4/fields'
import * as kea6 from '@/features/services/kea/dhcpv6/fields'
import * as kea6Models from '@/features/services/kea/dhcpv6/models'
import { settingsGroups as keaDdnsSettingsGroups } from '@/features/services/kea/ddns/fields'
import * as dnsmasq from '@/features/services/dnsmasq/fields'
import * as dnsmasqModels from '@/features/services/dnsmasq/models'
import { zoneModel } from '@/features/services/captiveportal/models'
import * as ids from '@/features/services/ids/fields'
import * as idsModels from '@/features/services/ids/models'
import * as monit from '@/features/services/monit/fields'
import * as monitModels from '@/features/services/monit/models'
import * as dhcrelay from '@/features/services/dhcrelay/models'
import { entryModel as radvdModel } from '@/features/services/radvd/models'
import { assignmentModel } from '@/features/interfaces/overview/models'
import * as devices from '@/features/interfaces/devices/models'
import { vipModel } from '@/features/interfaces/vips/models'
import { hostwatchFields } from '@/features/interfaces/hostwatch/fields'
import * as interfaceSettings from '@/features/interfaces/settings/fields'
import { dnsFields, pingFields, probeFields, traceFields } from '@/features/tools/fields'
import { neighborModel } from '@/features/interfaces/neighbors/models'
import * as wireguard from '@/features/vpn/wireguard/models'
import * as openvpn from '@/features/vpn/openvpn/models'
import * as ipsec from '@/features/vpn/ipsec/models'
import { settingsGroups as ipsecSettingsGroups } from '@/features/vpn/ipsec/fields'

// Keys derived from metadata (never from user data) must exist in the catalog.
// Each test below covers one metadata source that yields keys instead of
// strings; a new source of derived keys belongs here.

const missing = (keys: string[]) => keys.filter((key) => !i18next.exists(key))

describe('catalog coverage', () => {
  it('has the texts of every shell section', () => {
    const keys = sections.flatMap((s) => [
      sectionKey(s.id, 'label'),
      sectionKey(s.id, 'navigation'),
    ])
    expect(missing(keys)).toEqual([])
  })

  it('has the label of every static route and gateway field', () => {
    const forms: [string, readonly { key: string }[]][] = [
      ['routing.routes', schemaFields(routing.routeModel)],
      ['routing.gateways', schemaFields(routing.gatewayModel)],
    ]
    const keys = forms.flatMap(([base, fields]) =>
      fields.map(({ key }) => fieldKey(base, key, 'label'))
    )
    expect(missing(keys)).toEqual([])
  })

  it('has the label of every filter, NAT and shaper field', () => {
    const forms: [string, readonly { key: string; readonly?: boolean }[]][] = [
      ['firewall.nat.source_nat', schemaFields(nat.sourceNatModel)],
      ['firewall.nat.d_nat', schemaFields(nat.dnatModel)],
      ['firewall.nat.one_to_one', schemaFields(nat.oneToOneModel)],
      ['firewall.nat.npt', schemaFields(nat.nptModel)],
      ['firewall.rules', schemaFields(filterModel)],
      ['firewall.shaper.pipes', schemaFields(shaper.pipeModel)],
      ['firewall.shaper.queues', schemaFields(shaper.queueModel)],
      ['firewall.shaper.rules', schemaFields(shaper.shaperRuleModel)],
    ]
    // The audit's read-only fields are labelled by RuleAudit, not as fields.
    const keys = forms.flatMap(([base, fields]) =>
      fields.filter(({ readonly }) => !readonly).map(({ key }) => fieldKey(base, key, 'label'))
    )
    expect(missing(keys)).toEqual([])
  })

  it("has the label and help of every firewall setting, the title of every card, and the schedules' labels", () => {
    const base = 'firewall.settings'
    const keys = [
      ...firewallTabs.flatMap((tab) => [
        ...firewallSections[tab].map(({ id }) => sectionLegendKey(base, id)),
        ...firewallFields(tab).flatMap(({ key }) => [
          fieldKey(base, key, 'label'),
          fieldKey(base, key, 'help'),
        ]),
      ]),
      ...schemaFields(scheduleModel).map(({ key }) => fieldKey('firewall.schedules', key, 'label')),
      ...schemaFields(rangeModel).map(({ key }) =>
        fieldKey('firewall.schedule_ranges', key, 'label')
      ),
    ]
    expect(missing(keys)).toEqual([])
  })

  it('has the label of every Unbound field', () => {
    const forms: [string, readonly { key: string }[]][] = [
      ['services.unbound.overrides', schemaFields(unbound.hostModel)],
      ['services.unbound.aliases', schemaFields(unbound.aliasModel)],
      ['services.unbound.forwarding', forwardingFields],
      ['services.unbound.servers', schemaFields(unbound.serverModel)],
      ['services.unbound.blocklists', schemaFields(unbound.blocklistModel)],
      ['services.unbound.acls', schemaFields(unbound.aclModel)],
      ['services.unbound.acls.default', defaultAclFields],
      ['services.unbound.settings', settingsFields],
      ['services.unbound.tester', [{ key: 'domains' }, { key: 'source' }]],
    ]
    const keys = forms.flatMap(([base, fields]) =>
      fields.map(({ key }) => fieldKey(base, key, 'label'))
    )
    expect(missing(keys)).toEqual([])
  })

  it('has the label of every Kea field, and the subheading of every group', () => {
    const forms = [
      // Its card titles are literal keys in the drawer.
      ['services.kea.dhcpv4.subnets', [{ id: 'subnet', fields: schemaFields(kea4.subnetModel) }]],
      [
        'services.kea.dhcpv4.reservations',
        [{ id: 'reservation', fields: schemaFields(kea4.reservationModel) }],
      ],
      ['services.kea.dhcpv4.options', [{ id: 'option', fields: schemaFields(kea4.optionModel) }]],
      ['services.kea.dhcpv4.peers', [{ id: 'peer', fields: schemaFields(kea4.peerModel) }]],
      ['services.kea.dhcpv4.settings', kea4SettingsGroups],
      [
        'services.kea.dhcpv6.subnets',
        [{ id: 'subnet', fields: schemaFields(kea6Models.subnetModel) }],
      ],
      [
        'services.kea.dhcpv6.pd_pools',
        [{ id: 'pd_pool', fields: schemaFields(kea6Models.pdPoolModel) }],
      ],
      [
        'services.kea.dhcpv6.reservations',
        [{ id: 'reservation', fields: schemaFields(kea6Models.reservationModel) }],
      ],
      [
        'services.kea.dhcpv6.options',
        [{ id: 'option', fields: schemaFields(kea6Models.optionModel) }],
      ],
      ['services.kea.dhcpv6.peers', [{ id: 'peer', fields: schemaFields(kea6Models.peerModel) }]],
      ['services.kea.dhcpv6.settings', kea6.settingsGroups],
      ['services.kea.ddns.settings', keaDdnsSettingsGroups],
      ['vpn.ipsec_settings', ipsecSettingsGroups],
    ] as const
    const keys = forms.flatMap(([base, groups]) => [
      ...groupFields(groups).map(({ key }) => fieldKey(base, key, 'label')),
      // The first group of a drawer has no subheading; every card of Settings has a legend.
      ...groups
        .slice(base.endsWith('settings') ? 0 : 1)
        .map(({ id }) => sectionLegendKey(base, id)),
    ])
    expect(missing(keys)).toEqual([])
  })

  it('has the label of every Dnsmasq field, and the subheading of every settings group', () => {
    const records = [
      ['services.dnsmasq.hosts', schemaFields(dnsmasqModels.hostModel)],
      ['services.dnsmasq.domains', schemaFields(dnsmasqModels.domainModel)],
      ['services.dnsmasq.ranges', schemaFields(dnsmasqModels.rangeModel)],
      ['services.dnsmasq.options', schemaFields(dnsmasqModels.optionModel)],
      ['services.dnsmasq.boots', schemaFields(dnsmasqModels.bootModel)],
      ['services.dnsmasq.tags', schemaFields(dnsmasqModels.tagModel)],
    ] as const
    const base = 'services.dnsmasq.settings'
    const keys = [
      ...records.flatMap(([form, fields]) => fields.map(({ key }) => fieldKey(form, key, 'label'))),
      ...groupFields(dnsmasq.settingsGroups).map(({ key }) => fieldKey(base, key, 'label')),
      ...dnsmasq.settingsGroups.map(({ id }) => sectionLegendKey(base, id)),
    ]
    expect(missing(keys)).toEqual([])
  })

  it('has the label of every Captive Portal zone field', () => {
    const keys = schemaFields(zoneModel).map(({ key }) =>
      fieldKey('services.captive_portal.zones', key, 'label')
    )
    expect(missing(keys)).toEqual([])
  })

  it('has the label of every Intrusion Detection field, and the legend of every settings card', () => {
    const forms = [
      ['services.intrusion_detection.user_rules', schemaFields(idsModels.userRuleModel)],
      ['services.intrusion_detection.policies', schemaFields(idsModels.policyModel)],
      ['services.intrusion_detection.adjustments', schemaFields(idsModels.adjustmentModel)],
      ['services.intrusion_detection.settings', ids.settingsFields],
    ] as const
    const keys = [
      ...forms.flatMap(([base, fields]) => fields.map(({ key }) => fieldKey(base, key, 'label'))),
      ...ids.settingsGroups.map(({ id }) =>
        sectionLegendKey('services.intrusion_detection.settings', id)
      ),
    ]
    expect(missing(keys)).toEqual([])
  })

  it('has the label of every DHCP Relay field', () => {
    const keys = [
      ...schemaFields(dhcrelay.relayModel).map(({ key }) =>
        fieldKey('services.dhcp_relay.relays', key, 'label')
      ),
      ...schemaFields(dhcrelay.destinationModel).map(({ key }) =>
        fieldKey('services.dhcp_relay.destinations', key, 'label')
      ),
    ]
    expect(missing(keys)).toEqual([])
  })

  it('has the label and help of every Router Advertisements field', () => {
    const keys = schemaFields(radvdModel).flatMap(({ key }) =>
      (['label', 'help'] as const).map((part) =>
        fieldKey('services.router_advertisements.entries', key, part)
      )
    )
    expect(missing(keys)).toEqual([])
  })

  it('has the label of every interface assignment field', () => {
    const keys = schemaFields(assignmentModel).map(({ key }) =>
      fieldKey('interfaces.assignment', key, 'label')
    )
    expect(missing(keys)).toEqual([])
  })

  it('has the label of every virtual device field', () => {
    const forms: [string, readonly { key: string }[]][] = [
      ['interfaces.devices.vlan', schemaFields(devices.vlanModel)],
      ['interfaces.devices.lagg', schemaFields(devices.laggModel)],
      ['interfaces.devices.bridge', schemaFields(devices.bridgeModel)],
      ['interfaces.devices.loopback', schemaFields(devices.loopbackModel)],
      ['interfaces.devices.tap', schemaFields(devices.tapModel)],
      ['interfaces.wireless.devices', schemaFields(devices.wirelessModel)],
      ['interfaces.tunnels.gif', schemaFields(devices.gifModel)],
      ['interfaces.tunnels.gre', schemaFields(devices.greModel)],
      ['interfaces.tunnels.vxlan', schemaFields(devices.vxlanModel)],
      ['interfaces.vips.addresses', schemaFields(vipModel)],
      ['interfaces.hostwatch.settings', hostwatchFields],
      ['interfaces.settings', interfaceSettings.generalFields],
      ['interfaces.settings', interfaceSettings.ipv6Fields],
      ['tools.ping', pingFields],
      ['tools.trace', traceFields],
      ['tools.probe', probeFields],
      ['tools.dns', dnsFields],
      ['interfaces.neighbors', schemaFields(neighborModel)],
    ]
    const keys = forms.flatMap(([base, fields]) =>
      fields.map(({ key }) => fieldKey(base, key, 'label'))
    )
    expect(missing(keys)).toEqual([])
  })

  it('has the label of every Monit field, and the legend of every settings card', () => {
    const forms = [
      ['services.monit.services', schemaFields(monitModels.serviceModel)],
      ['services.monit.tests', schemaFields(monitModels.testModel)],
      ['services.monit.alerts', schemaFields(monitModels.alertModel)],
      ['services.monit.settings', monit.settingsGroups.flatMap(({ fields }) => fields)],
    ] as const
    const keys = [
      ...forms.flatMap(([base, fields]) => fields.map(({ key }) => fieldKey(base, key, 'label'))),
      ...monit.settingsGroups.map(({ id }) => sectionLegendKey('services.monit.settings', id)),
    ]
    expect(missing(keys)).toEqual([])
  })

  // These forms have no field metadata: their templates name the fields, so
  // the lists are the one place to keep in step with them.
  it('has the label of every gateway group field', () => {
    const fields: Record<string, string[]> = {
      'routing.gateway_groups': ['name', 'descr', 'trigger', 'poolopts'],
    }
    const keys = Object.entries(fields).flatMap(([base, names]) =>
      names.map((f) => fieldKey(base, f, 'label'))
    )
    expect(missing(keys)).toEqual([])
  })

  it('has a message for every multi-admin error the drawer can get', () => {
    // These two come from the proxy only, whose errorMessage is shown as is.
    const proxyOnly = ['instance_required', 'instance_disabled']
    const codes = ErrorCodeSchema.options.filter((code) => !proxyOnly.includes(code))
    expect(missing(codes.map(errorKey))).toEqual([])
  })

  // As above, for the settings forms; keep the groups sorted by key.
  it('has the label of every settings field', () => {
    const fields: Record<string, string[]> = {
      'settings.authentication.policy': [
        'authmode',
        'sudo_allow_wheel',
        'user_allow_gen_token',
        'noroot',
      ],
      'settings.backup.backups.retention': ['count'],
      'settings.general.appearance': ['language', 'theme'],
      'settings.general.identity': ['hostname', 'domain', 'timezone', 'deployment'],
      'settings.general.network': [
        'prefer_ipv4',
        'dnsservers',
        'dnssearchdomain',
        'dnsallowoverride',
        'dnslocalhost',
        'gw_switch_default',
      ],
      'settings.hardware.performance': [
        'crypto_hardware',
        'thermal_hardware',
        'powerd_enable',
        'powerd_ac_mode',
        'powerd_battery_mode',
        'disablebeep',
      ],
      'settings.hardware.storage': ['use_mfs_var', 'max_mfs_var', 'use_mfs_tmp', 'max_mfs_tmp'],
      'settings.management.console': [
        'primaryconsole',
        'secondaryconsole',
        'serialspeed',
        'serialusb',
        'console_menu_password',
        'autologout',
      ],
      'settings.management.ssh': [
        'enablesshd',
        'sshport',
        'sshinterfaces',
        'sshdpermitrootlogin',
        'sshpasswordauth',
        'ssh_kex',
        'ssh_ciphers',
        'ssh_macs',
        'ssh_keys',
        'ssh_keysig',
        'ssh_rekeylimit',
      ],
      'settings.management.web': [
        'ssl_certref',
        'webguiport',
        'webguiinterfaces',
        'http_redirect',
        'session_timeout',
        'login_messages',
        'ssl_ciphers',
        'ssl_hsts',
        'dns_rebind_check',
        'althostnames',
        'http_referer_check',
        'compression',
        'httpaccesslog',
        'loglighttpd',
      ],
      'settings.backup.snapshots': ['name', 'note', 'active', 'mountpoint', 'size', 'created'],
      'settings.certificates.authorities': [
        'action',
        'caref',
        'city',
        'commonname',
        'country',
        'crt_payload',
        'descr',
        'digest',
        'email',
        'key_type',
        'lifetime',
        'ocsp_uri',
        'organization',
        'organizationalunit',
        'prv_payload',
        'refcount',
        'serial',
        'state',
        'valid_from',
        'valid_to',
      ],
      'settings.certificates.certificates': [
        'action',
        'altnames_dns',
        'altnames_email',
        'altnames_ip',
        'altnames_uri',
        'caref',
        'cert_type',
        'city',
        'commonname',
        'country',
        'crt_payload',
        'csr_payload',
        'descr',
        'digest',
        'email',
        'in_use',
        'key_type',
        'lifetime',
        'ocsp_uri',
        'organization',
        'organizationalunit',
        'private_key_location',
        'prv_payload',
        'state',
        'valid_from',
        'valid_to',
      ],
      'settings.certificates.revocation': ['method', 'descr', 'text', 'serial', 'lifetime'],
      'settings.certificates.trust_store': ['store_intermediate_certs', 'fetch_crls'],
      'settings.hardware.tunables': ['tunable', 'value', 'descr', 'type', 'default_value'],
      'settings.high_availability.configuration': [
        'pfsyncinterface',
        'pfsyncpeerip',
        'disablepreempt',
        'disconnectppps',
        'pfsyncdefer',
        'synchronizetoip',
        'username',
        'password',
        'verifypeer',
        'syncitems',
      ],
      'settings.logging.local': ['loglocal', 'maxpreserve', 'maxfilesize'],
      'settings.logging.remote': [
        'enabled',
        'transport',
        'hostname',
        'port',
        'certificate',
        'rfc5424',
        'suppress',
        'description',
        'program',
        'level',
        'facility',
      ],
      'settings.scheduled_tasks': [
        'enabled',
        'description',
        'command',
        'minutes',
        'hours',
        'days',
        'months',
        'weekdays',
        'parameters',
      ],
      'settings.updates.settings': ['mirror', 'flavour', 'type', 'subscription', 'reboot', 'aux'],
      'settings.users.groups': [
        'scope',
        'gid',
        'name',
        'description',
        'priv',
        'member',
        'source_networks',
      ],
      'settings.users.users': [
        'scope',
        'uid',
        'disabled',
        'name',
        'password',
        'scrambled_password',
        'descr',
        'email',
        'comment',
        'landing_page',
        'language',
        'shell',
        'expires',
        'group_memberships',
        'priv',
        'otp_seed',
        'authorizedkeys',
      ],
    }
    const keys = Object.entries(fields).flatMap(([base, names]) =>
      names.map((f) => fieldKey(base, f, 'label'))
    )
    expect(missing(keys)).toEqual([])
  })

  it('has the types and card legends of the tunables', () => {
    const base = 'settings.hardware.tunables'
    const keys = [
      ...['runtime', 'boot_time', 'read_only', 'environment'].map((type) =>
        fieldKey(base, 'type', `options.${type}`)
      ),
      sectionLegendKey(base, 'tunable'),
    ]
    expect(missing(keys)).toEqual([])
  })

  it('has the reasons and the card legends of the revocation lists', () => {
    const base = 'settings.certificates.revocation'
    const keys = [
      ...[
        'not_revoked',
        'unspecified',
        'key_compromise',
        'ca_compromise',
        'affiliation_changed',
        'superseded',
        'cessation_of_operation',
        'certificate_hold',
      ].map((reason) => fieldKey(base, 'reason', `options.${reason}`)),
      ...['list', 'revoked', 'info', 'remove'].map((slug) => sectionLegendKey(base, slug)),
    ]
    expect(missing(keys)).toEqual([])
  })

  it('has the legend of every user card', () => {
    const slugs = ['user', 'membership', 'remove', 'otp', 'ssh']
    expect(missing(slugs.map((s) => sectionLegendKey('settings.users.users', s)))).toEqual([])
  })

  it('has the batch messages of every notifyBatch caller', () => {
    // Per verb: the message, the partial failure and, where records can
    // already be in the requested state, the "already" message.
    const batches = [
      { keys: 'routing.gateways.batch', verbs: ['removed', 'enabled', 'disabled'], already: true },
      { keys: 'routing.routes.batch', verbs: ['removed', 'enabled', 'disabled'], already: false },
      { keys: 'routing.gateway_groups.batch', verbs: ['removed'], already: false },
    ] as const
    const keys = batches.flatMap(({ keys: prefix, verbs, already }) =>
      verbs.flatMap((verb) => [
        batchKey(prefix, verb, ''),
        batchKey(prefix, verb, 'partial'),
        ...(already ? [batchKey(prefix, verb, 'already')] : []),
      ])
    )
    expect(missing(keys)).toEqual([])
  })

  describe('vpn records', () => {
    it('has the label of every WireGuard field', () => {
      const forms: [string, readonly { key: string }[]][] = [
        ['vpn.wireguard_instance', schemaFields(wireguard.instanceModel)],
        ['vpn.wireguard_peer', schemaFields(wireguard.peerModel)],
      ]
      const keys = forms.flatMap(([base, fields]) =>
        fields.map(({ key }) => fieldKey(base, key, 'label'))
      )
      expect(missing(keys)).toEqual([])
    })

    it('has the label of every OpenVPN field', () => {
      const forms: [string, readonly { key: string }[]][] = [
        ['vpn.openvpn_instance', schemaFields(openvpn.instanceModel)],
        ['vpn.openvpn_override', schemaFields(openvpn.overrideModel)],
        ['vpn.openvpn_static_key', schemaFields(openvpn.staticKeyModel)],
      ]
      const keys = forms.flatMap(([base, fields]) =>
        fields.map(({ key }) => fieldKey(base, key, 'label'))
      )
      expect(missing(keys)).toEqual([])
    })

    it('has the label of every IPsec field', () => {
      const forms: [string, readonly { key: string }[]][] = [
        ['vpn.ipsec_connection', schemaFields(ipsec.connectionModel)],
        ['vpn.ipsec_local', schemaFields(ipsec.localModel)],
        ['vpn.ipsec_remote', schemaFields(ipsec.remoteModel)],
        ['vpn.ipsec_child', schemaFields(ipsec.childModel)],
        ['vpn.ipsec_pool', schemaFields(ipsec.poolModel)],
        ['vpn.ipsec_psk', schemaFields(ipsec.preSharedKeyModel)],
        ['vpn.ipsec_key_pair', schemaFields(ipsec.keyPairModel)],
        ['vpn.ipsec_vti', schemaFields(ipsec.vtiModel)],
        ['vpn.ipsec_manual_spd', schemaFields(ipsec.manualSpdModel)],
      ]
      const keys = forms.flatMap(([base, fields]) =>
        fields.map(({ key }) => fieldKey(base, key, 'label'))
      )
      expect(missing(keys)).toEqual([])
    })
  })
})
