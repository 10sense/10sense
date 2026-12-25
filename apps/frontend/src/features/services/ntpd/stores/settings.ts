import { defineStore } from 'pinia'
import { pluginSettingsForm, type SystemForm } from '@/features/app/stores/pluginSettingsForm'

/** The fields of the GPS tab. */
const gpsFields = {
  type: 'select',
  port: 'select',
  speed: 'select',
  nmea: 'multi',
  fudge1: 'text',
  fudge2: 'text',
  stratum: 'text',
  prefer: 'flag',
  noselect: 'flag',
  flag1: 'flag',
  flag2: 'flag',
  flag3: 'flag',
  flag4: 'flag',
  subsec: 'flag',
  refid: 'text',
  initcmd: 'text',
} as const
export type GpsForm = SystemForm<typeof gpsFields>

/**
 * The flat forms of Network Time (legacy services_ntpd.php, services_ntpd_gps.php
 * and services_ntpd_pps.php), through the os-10sense plugin's settings
 * endpoint. Each saves and applies on its own: ntpd restarts.
 */
export const useNtpdSettingsStore = defineStore('services/ntpd/settings', () => ({
  settings: pluginSettingsForm(
    'ntpd',
    'settings',
    {
      clientmode: 'flag',
      interface: 'multi',
      orphan: 'text',
      maxclock: 'text',
      statsgraph: 'flag',
      logpeer: 'flag',
      logsys: 'flag',
      clockstats: 'flag',
      loopstats: 'flag',
      peerstats: 'flag',
      kod: 'flag',
      limited: 'flag',
      nomodify: 'flag',
      noquery: 'flag',
      noserve: 'flag',
      nopeer: 'flag',
      notrap: 'flag',
      leapsec: 'text',
      custom_options: 'text',
    },
    // As upstream, only full administrators change it.
    ['custom_options']
  ),
  gps: pluginSettingsForm('ntpd', 'gps', gpsFields),
  pps: pluginSettingsForm('ntpd', 'pps', {
    port: 'select',
    fudge1: 'text',
    stratum: 'text',
    flag2: 'flag',
    flag3: 'flag',
    flag4: 'flag',
    refid: 'text',
  }),
}))
