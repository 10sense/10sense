// Sample rows for the lists of the Settings tabs, which upstream serves from
// legacy pages without an API. They are invented, and the tabs say so: the
// firewall's own schedules and scrub rules cannot be read. Forms stay empty,
// as on every tab without an API.

/** A schedule, as upstream's list shows it (firewall_schedule.php). */
export interface SampleSchedule {
  name: string
  /** One line per time range: the days, the times and the range's description. */
  ranges: string[]
  description: string
}

export const sampleSchedules: SampleSchedule[] = [
  {
    name: 'office_hours',
    ranges: ['Mon–Fri 08:00–18:00 (Weekdays)'],
    description: 'Office hours',
  },
  {
    name: 'maintenance',
    ranges: ['Sun 02:00–04:00 (Backups)', 'Wed 22:00–23:00 (Updates)'],
    description: 'Maintenance windows',
  },
]

/** A scrub rule, as upstream's "Detailed settings" list shows it (firewall_scrub.php). */
export interface SampleScrubRule {
  interfaces: string
  source: string
  destination: string
  description: string
}

export const sampleScrubRules: SampleScrubRule[] = [
  {
    interfaces: 'WAN',
    source: 'any',
    destination: 'any',
    description: 'Clamp MSS for PPPoE',
  },
  {
    interfaces: 'LAN, OPT1',
    source: 'LAN net',
    destination: 'any',
    description: 'Clear DF for NFS clients',
  },
]
