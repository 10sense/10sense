import { table, type MockSection } from './types'
import {
  mdiAccountGroup,
  mdiCalendarMonth,
  mdiCog,
  mdiFileDocument,
  mdiFormatListBulletedSquare,
  mdiShieldHalfFull,
  mdiSpeedometer,
  mdiSquareWave,
  mdiSwapHorizontal,
  mdiSwapVertical,
  mdiTagMultiple,
} from '@mdi/js'

/** Firewall, with sample data. Labels follow upstream's forms. */
export const firewallSection: MockSection = {
  id: 'firewall',
  label: 'Firewall',
  groups: [
    {
      heading: 'Policy',
      pages: [
        {
          id: 'rules',
          label: 'Rules',
          icon: mdiShieldHalfFull,
          create: 'Add rule',
          table: table(
            ['Description', 'Action', 'Interface', 'Protocol', 'Source', 'Destination', 'Port'],
            ['Anti-lockout', 'Pass', 'LAN', 'TCP', 'any', 'This Firewall', '443'],
            ['Allow LAN to any', 'Pass', 'LAN', 'any', 'LAN net', 'any', 'any'],
            ['Block bogons', 'Block', 'WAN', 'any', 'bogons', 'any', 'any']
          ),
        },
        {
          id: 'nat',
          label: 'NAT',
          icon: mdiSwapHorizontal,
          tabs: [
            {
              id: 'destination',
              label: 'Destination',
              create: 'Add rule',
              table: table(
                ['Description', 'Interface', 'Destination Port', 'Redirect Target IP'],
                ['Web server', 'WAN', '443', '10.11.11.20']
              ),
            },
            {
              id: 'source',
              label: 'Source',
              create: 'Add rule',
              cards: [
                {
                  title: 'Outbound NAT',
                  fields: [['Mode', ['Automatic', 'Hybrid', 'Manual', 'Disabled']]],
                },
              ],
              table: table(
                ['Description', 'Interface', 'Source Address', 'Translate Source IP'],
                ['Lab VPN out', 'WAN', '10.11.80.0/24', 'Interface address']
              ),
            },
            {
              id: 'one-to-one',
              label: 'One-to-One',
              create: 'Add rule',
              table: table(
                ['Description', 'Interface', 'External network', 'Source'],
                ['Mail host', 'WAN', '203.0.113.10/32', '10.11.11.25/32']
              ),
            },
            {
              id: 'nptv6',
              label: 'NPTv6',
              create: 'Add rule',
              table: table(
                ['Description', 'Interface', 'Internal IPv6 Prefix', 'External IPv6 Prefix'],
                ['ULA translation', 'WAN', 'fd00::/64', '2001:db8:1::/64']
              ),
            },
            {
              id: 'options',
              label: 'Options',
              cards: [
                {
                  title: 'NAT reflection',
                  fields: [
                    ['Reflection for destination NAT', false],
                    ['Reflection for 1:1', false],
                    ['Automatic source NAT for Reflection', false],
                  ],
                },
              ],
            },
          ],
        },
        {
          id: 'shaper',
          label: 'Traffic shaper',
          icon: mdiSpeedometer,
          tabs: [
            {
              id: 'rules',
              label: 'Rules',
              create: 'Add rule',
              table: table(
                ['Description', 'Interface', 'Protocol', 'Source', 'Destination', 'Target'],
                ['VoIP first', 'WAN', 'udp', 'any', 'any', 'VoIP']
              ),
            },
            {
              id: 'pipes',
              label: 'Pipes',
              create: 'Add pipe',
              table: table(
                ['Description', 'Bandwidth', 'Mask'],
                ['Download', '100 Mbit/s', 'none']
              ),
            },
            {
              id: 'queues',
              label: 'Queues',
              create: 'Add queue',
              table: table(['Description', 'Pipe', 'Weight'], ['VoIP', 'Download', '90']),
            },
            {
              id: 'status',
              label: 'Status',
              table: table(['Pipe / queue', 'Packets', 'Bytes'], ['Download', '12 004', '9.1 MB']),
            },
          ],
        },
      ],
    },
    {
      heading: 'Objects',
      pages: [
        {
          id: 'aliases',
          label: 'Aliases',
          icon: mdiFormatListBulletedSquare,
          tabs: [
            {
              id: 'aliases',
              label: 'Aliases',
              create: 'Add alias',
              table: table(
                ['Name', 'Type', 'Content', 'Description'],
                ['web_servers', 'Host(s)', '10.11.11.20', 'Web servers'],
                ['bogons', 'External (advanced)', '–', 'bogon networks']
              ),
            },
            {
              id: 'contents',
              label: 'Contents',
              table: table(['Address', 'Alias'], ['10.11.11.20', 'web_servers']),
            },
            {
              id: 'data-sources',
              label: 'Data sources',
              cards: [
                { title: 'GeoIP database', fields: [['Url', '']] },
                {
                  title: 'Bogon networks',
                  fields: [['Bogon Update Frequency', ['Monthly', 'Weekly', 'Daily']]],
                },
                {
                  title: 'Alias updates',
                  fields: [
                    ['Host alias resolve interval', ''],
                    ['Alias check URL certificates', false],
                  ],
                },
              ],
            },
          ],
        },
        {
          id: 'groups',
          label: 'Interface groups',
          icon: mdiAccountGroup,
          create: 'Add group',
          table: table(
            ['Name', 'Members', 'Sequence', 'Description'],
            ['internal', 'LAN, OPT1', '0', 'Internal networks']
          ),
        },
        {
          id: 'schedules',
          label: 'Schedules',
          icon: mdiCalendarMonth,
          create: 'Add schedule',
          table: table(['Name', 'Active', 'Description'], ['office_hours', 'Yes', 'Mon–Fri']),
        },
        {
          id: 'categories',
          label: 'Categories',
          icon: mdiTagMultiple,
          create: 'Add category',
          table: table(['Name', 'Color', 'Automatic'], ['Lab', '#0d6efd', 'No']),
        },
      ],
    },
    {
      heading: 'Diagnostics',
      pages: [
        {
          id: 'live-log',
          label: 'Live log',
          icon: mdiFileDocument,
          tabs: [
            {
              id: 'view',
              label: 'Live view',
              table: table(
                ['Time', 'Action', 'Interface', 'Source', 'Destination'],
                ['09:14:02', 'Block', 'WAN', '198.51.100.7:51234', '203.0.113.2:23'],
                ['09:14:01', 'Pass', 'LAN', '10.11.11.20:40122', '9.9.9.9:53']
              ),
            },
            {
              id: 'overview',
              label: 'Overview',
              table: table(['Action', 'Count'], ['Pass', '1 204'], ['Block', '311']),
            },
          ],
        },
        {
          id: 'connections',
          label: 'Connections',
          icon: mdiSwapVertical,
          tabs: [
            {
              id: 'states',
              label: 'States',
              table: table(
                ['Interface', 'Protocol', 'Source', 'Destination', 'State'],
                ['LAN', 'tcp', '10.11.11.20:40122', '10.11.11.1:443', 'ESTABLISHED']
              ),
            },
            {
              id: 'sessions',
              label: 'Sessions',
              table: table(
                ['Protocol', 'Source', 'Destination', 'Age', 'Bytes'],
                ['tcp', '10.11.11.20:40122', '10.11.11.1:443', '00:02:11', '48 kB']
              ),
            },
          ],
        },
        {
          id: 'statistics',
          label: 'Statistics',
          icon: mdiSquareWave,
          table: table(
            ['Counter', 'Value'],
            ['Current states', '214'],
            ['State searches', '98 311']
          ),
        },
      ],
    },
    {
      pages: [
        {
          id: 'settings',
          label: 'Settings',
          icon: mdiCog,
          tabs: [
            {
              id: 'filtering',
              label: 'Filtering',
              cards: [
                {
                  title: 'Automatic rules',
                  fields: [
                    ['Disable reply-to', false],
                    ['Disable anti-lockout', false],
                    ['Disable RFC4890 requirement rules', false],
                    ['Disable port 0 block', false],
                    ['Disable sshlockout', false],
                    ['Disable rate limit rule', false],
                  ],
                },
                {
                  title: 'Multi-WAN',
                  fields: [
                    ['Sticky connections', false],
                    ['Source tracking timeout', ''],
                    ['Shared forwarding', false],
                    ['Disable force gateway', false],
                  ],
                },
                {
                  title: 'Gateway monitoring',
                  fields: [['Skip rules when gateway is down', false]],
                },
                { title: 'Schedules', fields: [['Schedule States', false]] },
              ],
            },
            {
              id: 'state-table',
              label: 'State table',
              cards: [
                {
                  title: 'Stateful Firewall',
                  fields: [
                    ['Disable firewall', false],
                    ['Optimization', ['normal', 'high-latency', 'aggressive', 'conservative']],
                    ['Bind states to interface', false],
                    ['Adaptive start', ''],
                    ['Adaptive end', ''],
                    ['Maximum states', ''],
                    ['Maximum table entries', ''],
                    ['Static route filtering', false],
                    ['Keep counters', false],
                    ['Maximum fragments', ''],
                  ],
                },
                {
                  title: 'Syncookies',
                  fields: [
                    ['Mode', ['never', 'always', 'adaptive']],
                    ['Adaptive start', ''],
                    ['Adaptive end', ''],
                  ],
                },
                {
                  title: 'Scrub',
                  fields: [
                    ['Enable scrub', true],
                    ['IP Do-Not-Fragment', false],
                    ['IP Random ID', false],
                  ],
                },
              ],
            },
            {
              id: 'logging',
              label: 'Logging',
              cards: [
                {
                  title: 'Logging',
                  fields: [
                    ['Default block', true],
                    ['Default pass', false],
                    ['Source NAT', false],
                    ['Bogon networks', true],
                    ['Private networks', true],
                    ['Debug', ['Generate debug messages for various errors']],
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ],
}
