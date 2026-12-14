import { table, type MockCard, type MockTab } from '../types'
import { dot, removal } from './helpers'

// Upstream's General, GPS and PPS pages are legacy PHP (services_ntpd*.php), so
// these fields are written by hand.

const ports = ['none', 'cuau0', 'cuaU0']

/** A time server. Upstream edits these in a table on the General page. */
function serverCards([
  network = '',
  pool = 'No',
  prefer = 'No',
  iburst = 'No',
  noselect = 'No',
]: string[] = []): MockCard[] {
  return [
    {
      title: 'Time server',
      fields: [
        ['Network', network],
        [
          'Prefer',
          prefer === 'Yes',
          'The "prefer" option indicates that NTP should favor the use of this server more than all others.',
        ],
        [
          'Pool',
          pool === 'Yes',
          'The "pool" option marks this entry as a pool hostname, allowing NTP to resolve and use multiple servers from it.',
        ],
        [
          'Iburst',
          iburst === 'Yes',
          'The "iburst" option enables faster clock synchronisation on startup at the expense of the peer.',
        ],
        [
          'Do not use',
          noselect === 'Yes',
          'The "do not use" option indicates that NTP should not use this server for time, but stats for this server will be collected and displayed.',
        ],
      ],
    },
  ]
}

const advanced = (key: string, label: string, value: boolean) => ({
  key,
  label,
  value,
  advanced: true,
})

export const networkTimeTabs: MockTab[] = [
  {
    id: 'status',
    label: 'Status',
    refresh: true,
    // Hidden: type, when, poll, reach, delay, jitter.
    table: table(
      ['Server', 'Status', 'Ref ID', 'Stratum', 'Offset'],
      [
        '162.159.200.1',
        'Active Peer',
        '10.55.8.4',
        '3',
        '0.412',
        'Unicast',
        '41',
        '64',
        '377',
        '8.914',
        '0.201',
      ],
      [
        '193.190.230.66',
        'Candidate',
        '.MRS.',
        '1',
        '-0.118',
        'Unicast',
        '12',
        '64',
        '377',
        '11.302',
        '0.355',
      ],
      [
        '45.87.78.35',
        'Outlier',
        '193.79.237.14',
        '2',
        '4.903',
        'Unicast',
        '58',
        '64',
        '377',
        '14.771',
        '1.094',
      ],
      [
        '0.opnsense.pool.ntp.org',
        'Pool Placeholder',
        '.POOL.',
        '16',
        '0.000',
        'Pool',
        '–',
        '64',
        '0',
        '0.000',
        '0.000',
      ]
    ),
    rowStatus: dot(1, { 'Active Peer': 'success', Candidate: 'success', Outlier: 'warning' }),
    drawerReadOnly: true,
    drawer: ([
      server = '',
      status = '',
      refid = '',
      stratum = '',
      offset = '',
      type = '',
      when = '',
      poll = '',
      reach = '',
      delay = '',
      jitter = '',
    ]) => [
      {
        title: 'Peer',
        info: [
          ['Status', status],
          ['Server', server],
          ['Ref ID', refid],
          ['Stratum', stratum],
          ['Type', type],
          ['When', when],
          ['Poll', poll],
          ['Reach', reach],
          ['Delay', delay],
          ['Offset', offset],
          ['Jitter', jitter],
        ],
      },
    ],
  },
  {
    id: 'gps-status',
    label: 'GPS status',
    cards: [
      {
        title: 'GPS Information',
        info: [
          ['Latitude', '52.37403 (52° 22.44180N)'],
          ['Longitude', '4.88969 (4° 53.38140E)'],
          ['Altitude', '2.0 M'],
          ['Satellites', 'in view 11, in use 8'],
        ],
        actions: ['View on Google Maps'],
      },
    ],
    states: [
      {
        when: 'No GPS is connected',
        notice: { text: 'No valid GPS fields available.', variant: 'secondary' },
      },
    ],
  },
  {
    id: 'servers',
    label: 'Time servers',
    create: 'Add server',
    notice: {
      text: 'For best results three to five servers should be configured here. When no servers are specified NTP will be completely disabled.',
    },
    table: table(
      ['Network', 'Pool', 'Prefer', 'Iburst', 'Do not use'],
      ['0.opnsense.pool.ntp.org', 'Yes', 'No', 'Yes', 'No'],
      ['1.opnsense.pool.ntp.org', 'Yes', 'No', 'Yes', 'No'],
      ['time.cloudflare.com', 'No', 'Yes', 'Yes', 'No'],
      ['ntp.lab.example', 'No', 'No', 'No', 'Yes']
    ),
    createDrawer: () => serverCards(),
    drawer: serverCards,
    remove: removal('server'),
  },
  {
    id: 'settings',
    label: 'Settings',
    save: 'Save',
    cards: [
      {
        title: 'General',
        fields: [
          ['Client mode', false, 'Quit NTP server immediately after time synchronisation'],
          [
            'Interfaces',
            { options: ['LAN', 'WAN', 'OPT1'], selected: [] },
            'Interfaces to listen on and send outgoing queries.',
          ],
          {
            key: 'orphan',
            label: 'Orphan mode',
            value: '',
            placeholder: '12',
            help: '(0-15)\nOrphan mode allows the system clock to be used when no other clocks are available. The number here specifies the stratum reported during orphan mode and should normally be set to a number high enough to insure that any other servers available to clients are preferred over this server.',
          },
          {
            key: 'maxclock',
            label: 'Maxclock',
            value: '',
            placeholder: '10',
            help: '(2-99)\nSpecify the maximum number of servers retained by the server discovery schemes. The default is 10, which should typically be changed. This should be an odd number (to most effectively outvote falsetickers) typically two or three more than minclock (1), plus the number of pool entries. The pool entries must be added as maxclock, but not minclock, which also counts the pool entries themselves. For example, tos maxclock 11 with four pool lines would keep 7 associations.',
          },
          ['NTP graphs', false, 'Enable RRD graphs of NTP statistics'],
        ],
      },
      {
        title: 'Syslog logging',
        description:
          'These options enable additional messages from NTP to be written to the System Log.',
        fields: [
          ['Enable logging of peer messages', false],
          ['Enable logging of system messages', false],
        ],
      },
      {
        title: 'Statistics logging',
        description: 'These options will create persistent daily log files in /var/log/ntp.',
        fields: [
          advanced('clockstats', 'Enable logging of reference clock statistics', false),
          advanced('loopstats', 'Enable logging of clock discipline statistics', false),
          advanced('peerstats', 'Enable logging of NTP peer statistics', false),
        ],
      },
      {
        title: 'Access restrictions',
        description: 'These options control access to NTP.',
        fields: [
          advanced('kod', "Enable Kiss-o'-death packets", true),
          advanced('limited', 'Enable Rate limiting', true),
          advanced(
            'nomodify',
            'Deny state modifications (i.e. run time configuration) by ntpq and ntpdc',
            true
          ),
          advanced('noquery', 'Disable ntpq and ntpdc queries', false),
          advanced('noserve', 'Disable all except ntpq and ntpdc queries', false),
          advanced('nopeer', 'Deny packets that attempt a peer association', true),
          advanced('notrap', 'Deny mode 6 control message trap service', true),
        ],
      },
      {
        title: 'Leap seconds',
        description:
          'A leap second file allows NTP to advertise an upcoming leap second addition or subtraction. Normally this is only useful if this server is a stratum 1 time server.',
        fields: [
          {
            key: 'leapsec',
            label: 'Leap second configuration as text',
            value: { textarea: '' },
            advanced: true,
          },
        ],
        actions: ['Select a file to upload…'],
      },
      {
        title: 'Advanced',
        fields: [
          {
            key: 'custom_options',
            label: 'Advanced',
            value: { textarea: '' },
            advanced: true,
            help: 'This option will be removed in the future due to being insecure by nature. In the mean time only full administrators are allowed to change this setting.\nEnter any additional options you would like to add to the network time configuration here, separated by a space or newline.',
          },
        ],
      },
    ],
  },
  {
    id: 'gps',
    label: 'GPS',
    save: 'Save',
    notice: {
      text: 'A GPS connected via a serial port may be used as a reference clock for NTP. If the GPS also supports PPS and is properly configured, and connected, that GPS may also be used as a Pulse Per Second clock reference. NOTE: a USB GPS may work, but is not recommended due to USB bus timing issues. For the best results, NTP should have at least three sources of time.',
      variant: 'secondary',
    },
    cards: [
      {
        title: 'GPS',
        fields: [
          [
            'GPS',
            ['Generic', 'Default', 'Garmin', 'MediaTek', 'SiRF', 'U-Blox', 'SureGPS', 'Custom'],
            'This option allows you to select a predefined configuration.\nSelect Generic if your GPS is not listed.\nThe predefined configurations assume your GPS has already been set to NMEA mode.',
          ],
          [
            'Serial port',
            ports,
            'All serial ports are listed, be sure to pick the port with the GPS attached.',
          ],
          [
            'Serial port baud rate',
            ['4800', '9600', '19200', '38400', '57600', '115200'],
            'Note: A higher baud rate is generally only helpful if the GPS is sending too many sentences. It is recommended to configure the GPS to send only one sentence at a baud rate of 4800 or 9600.',
          ],
          [
            'NMEA sentences',
            { options: ['All', 'RMC', 'GGA', 'GLL', 'ZDA or ZDG'], selected: ['All'] },
            'By default NTP will listen for all supported NMEA sentences. Here one or more sentences to listen for may be specified.',
          ],
          [
            'Fudge time 1 (seconds)',
            '',
            'Fudge time 1 is used to specify the GPS PPS signal offset (default: 0.0).',
          ],
          [
            'Fudge time 2 (seconds)',
            '',
            'Fudge time 2 is used to specify the GPS time offset (default: 0.0).',
          ],
          [
            'Stratum',
            '',
            '(0-16)\nThis may be used to change the GPS Clock stratum (default: 0). This may be useful if, for some reason, you want ntpd to prefer a different clock',
          ],
          [
            'Clock ID',
            '',
            '(1 to 4 characters)\nThis may be used to change the GPS Clock ID (default: GPS).',
          ],
        ],
      },
      {
        title: 'Flags',
        description: 'Normally there should be no need to change these options from the defaults.',
        fields: [
          ['NTP should prefer this clock (default: enabled).', true],
          [
            'NTP should not use this clock, it will be displayed for reference only (default: disabled).',
            false,
          ],
          ['Enable PPS signal processing (default: enabled).', true],
          ['Enable falling edge PPS signal processing (default: rising edge).', false],
          ['Enable kernel PPS clock discipline (default: enabled).', true],
          ['Obscure location in timestamp (default: unobscured).', false],
          ['Log the sub-second fraction of the received time stamp (default: Not logged).', false],
        ],
      },
      {
        title: 'GPS Initialization',
        fields: [
          {
            key: 'initcmd',
            label: 'GPS Initialization commands',
            value: { textarea: '$PUBX,40,GSV,0,0,0,0*59\n$PUBX,40,GLL,0,0,0,0*5C' },
            advanced: true,
            help: 'Note: Commands entered here will be sent to the GPS during initialization. Please read and understand your GPS documentation before making any changes here.',
          },
          {
            key: 'nmeastring',
            label: 'NMEA checksum calculator',
            value: '',
            advanced: true,
            help: 'Enter the text between "$" and "*" of a NMEA command string.',
          },
        ],
        actions: ['Calculate'],
      },
    ],
  },
  {
    id: 'pps',
    label: 'PPS',
    save: 'Save',
    notice: {
      text: 'Devices with a Pulse Per Second output such as radios that receive a time signal from DCF77 (DE), JJY (JP), MSF (GB) or WWVB (US) may be used as a PPS reference for NTP. A serial GPS may also be used, but the serial GPS driver would usually be the better option. A PPS signal only provides a reference to the change of a second, so at least one other source to number the seconds is required. At least 3 additional time sources should be configured to reliably supply the time of each PPS pulse.',
      variant: 'secondary',
    },
    cards: [
      {
        title: 'PPS',
        fields: [
          [
            'Serial port',
            ports,
            'All serial ports are listed, be sure to pick the port with the PPS source attached.',
          ],
          [
            'Fudge time (seconds)',
            '',
            'Fudge time is used to specify the PPS signal offset from the actual second such as the transmission delay between the transmitter and the receiver. (default: 0.0).',
          ],
          [
            'Stratum',
            '',
            '(0-16)\nThis may be used to change the PPS Clock stratum (default: 0). This may be useful if, for some reason, you want ntpd to prefer a different clock and just monitor this source.',
          ],
          [
            'Clock ID',
            '',
            '(1 to 4 characters)\nThis may be used to change the PPS Clock ID (default: PPS).',
          ],
        ],
      },
      {
        title: 'Flags',
        description: 'Normally there should be no need to change these options from the defaults.',
        fields: [
          ['Enable falling edge PPS signal processing (default: rising edge).', false],
          ['Enable kernel PPS clock discipline (default: disabled).', false],
          [
            'Record a timestamp once for each second, useful for constructing Allan deviation plots (default: disabled).',
            false,
          ],
        ],
      },
    ],
  },
]
