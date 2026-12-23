import { logUrl, type AccessMap } from '@/features/app/access'
import { servicesPaths } from './paths'

/** The legacy NTP pages' settings, which the plugin serves. */
const ntpSettings = (page: string) => ['/api/tensense/settings/get', page]

export const servicesAccess: AccessMap = {
  [servicesPaths.status]: ['/api/core/service/search'],
  [servicesPaths.unbound]: ['/api/unbound/settings/get'],
  [servicesPaths.unboundOverrides]: ['/api/unbound/settings/search_host_override'],
  [servicesPaths.unboundStatistics]: ['/api/unbound/diagnostics/stats'],
  [servicesPaths.unboundLogs]: [logUrl('resolver')],
  [servicesPaths.keaDhcpv4]: ['/api/kea/dhcpv4/get'],
  [servicesPaths.keaDhcpv4Leases]: ['/api/kea/leases4/search'],
  [servicesPaths.keaDhcpv4Logs]: [logUrl('kea')],
  [servicesPaths.keaDhcpv6]: ['/api/kea/dhcpv6/get'],
  [servicesPaths.keaDhcpv6Leases]: ['/api/kea/leases6/search'],
  [servicesPaths.keaDhcpv6Logs]: [logUrl('kea')],
  [servicesPaths.keaDdns]: ['/api/kea/ddns/get'],
  [servicesPaths.keaDdnsLogs]: [logUrl('kea')],
  [servicesPaths.captivePortal]: ['/api/captiveportal/session/search'],
  [servicesPaths.captivePortalLogs]: [logUrl('portalauth')],
  [servicesPaths.dnsmasq]: ['/api/dnsmasq/settings/get'],
  [servicesPaths.dnsmasqLogs]: [logUrl('dnsmasq')],
  [servicesPaths.ids]: ['/api/ids/settings/get'],
  [servicesPaths.idsLogs]: [logUrl('suricata')],
  [servicesPaths.dhcpRelay]: ['/api/dhcrelay/settings/search_relay'],
  [servicesPaths.dhcpRelayLogs]: [logUrl('dhcrelay')],
  [servicesPaths.routerAdvertisements]: ['/api/radvd/settings/search_entry'],
  // radvd logs to the system's log.
  [servicesPaths.routerAdvertisementsLogs]: [logUrl('system')],
  [servicesPaths.networkTimeStatus]: ['/api/ntpd/service/status', '/api/ntpd/service/meta'],
  [servicesPaths.networkTimeGpsStatus]: ['/api/ntpd/service/gps'],
  [servicesPaths.networkTimeServers]: ['/api/tensense/ntp_servers/search', '/services_ntpd.php'],
  [servicesPaths.networkTimeSettings]: ntpSettings('/services_ntpd.php'),
  [servicesPaths.networkTimeGps]: ntpSettings('/services_ntpd_gps.php'),
  [servicesPaths.networkTimePps]: ntpSettings('/services_ntpd_pps.php'),
  [servicesPaths.monit]: ['/api/monit/settings/get_general'],
  [servicesPaths.monitStatus]: ['/api/monit/status/get/xml'],
  [servicesPaths.monitLogs]: [logUrl('monit')],
}
