import { logUrl, type AccessMap } from '@/features/app/access'
import { interfacesPaths } from './paths'

export const interfacesAccess: AccessMap = {
  [interfacesPaths.interfaces]: [
    '/api/interfaces/assignment/search_item',
    '/api/interfaces/overview/interfaces_info',
  ],
  [interfacesPaths.vipAddresses]: ['/api/interfaces/vip_settings/search_item'],
  [interfacesPaths.vipStatus]: ['/api/diagnostics/interface/get_vip_status'],
  [interfacesPaths.vipPfsync]: ['/api/diagnostics/interface/get_pfsync_nodes'],
  [interfacesPaths.hostwatchHosts]: ['/api/hostdiscovery/service/search'],
  [interfacesPaths.hostwatchSettings]: ['/api/hostdiscovery/settings/get'],
  [interfacesPaths.hostwatchLogs]: [logUrl('hostwatch')],
  [interfacesPaths.neighbors]: ['/api/interfaces/neighbor_settings/search_item'],
  [interfacesPaths.vlan]: ['/api/interfaces/vlan_settings/search_item'],
  [interfacesPaths.lagg]: ['/api/interfaces/lagg_settings/search_item'],
  [interfacesPaths.bridge]: ['/api/interfaces/bridge_settings/search_item'],
  [interfacesPaths.loopback]: ['/api/interfaces/loopback_settings/search_item'],
  [interfacesPaths.tap]: ['/api/interfaces/tap_settings/search_item'],
  [interfacesPaths.gif]: ['/api/interfaces/gif_settings/search_item'],
  [interfacesPaths.gre]: ['/api/interfaces/gre_settings/search_item'],
  [interfacesPaths.vxlan]: ['/api/interfaces/vxlan_settings/search_item'],
  [interfacesPaths.pointToPoint]: ['/api/tensense/ppps/search', '/interfaces_ppps.php'],
  [interfacesPaths.packetCapture]: ['/api/diagnostics/packet_capture/search_jobs'],
  [interfacesPaths.netstat]: ['/api/diagnostics/interface/get_interface_statistics'],
  [interfacesPaths.settings]: ['/api/interfaces/settings/get'],
  [interfacesPaths.wirelessDevices]: ['/api/interfaces/wireless_settings/search_item'],
  [interfacesPaths.wirelessStatus]: ['/api/tensense/wireless/devices', '/status_wireless.php'],
  // Pages of the mock (features/mock/interfaces.ts): the tests are real tools.
  '/interfaces/tests/ping': ['/api/diagnostics/ping/get'],
  '/interfaces/tests/trace-route': ['/api/diagnostics/traceroute/get'],
  '/interfaces/tests/port-probe': ['/api/diagnostics/portprobe/get'],
  '/interfaces/tests/dns-lookup': ['/api/diagnostics/dns_diagnostics/get'],
}
