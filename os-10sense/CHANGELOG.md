# os-10sense

## 0.19.1

### Patch Changes

- 98bdd67: The Advanced switch on the Settings tabs of Intrusion Detection, Monit, Dnsmasq, Kea DHCPv4, Kea DHCPv6 and Kea DDNS, and on Netflow's Capture tab, now sits at the end of the first card's heading, as on the other settings tabs, instead of in a row of its own above the form.

## 0.19.0

### Minor Changes

- 286330c: Settings forms and cards on a tab are the page's width on small and medium screens, and at most three quarters of it on large screens, instead of a fixed 40rem.

### Patch Changes

- 091d804: The web interface's files are grouped by section of the navigation: the first page of a section fetches about 10 files instead of 25 to 55, and every other page of that section is then already loaded. The start page fetches a little more than before (about 610 KB instead of 470 KB, compressed); the whole interface downloads in 41 files and about 1 MB instead of 470 files and 1.3 MB.

## 0.18.0

### Minor Changes

- 6529916: Firewall › Diagnostics › Aliases: browse the entries of each alias table with their counters, add or remove an address, flush a table, and find which tables hold an address.
- 6529916: Firewall Aliases: the list of aliases, filtered by type and category, with an edit drawer that asks what each type needs; enable, disable, export and remove several at once, JSON import and export; GeoIP settings and the GeoIP and bogons updates.
- 6529916: Firewall: Categories (with CSV import and export) and interface Groups, each a list with an edit drawer, as upstream's pages. Groups are applied with the pending-changes button.
- 84b2994: Firewall › Diagnostics: States, Sessions and Statistics.

  States lists pf's state table, paged, sorted and searched by the firewall, and filtered by the rule that made each state (kept in the URL). A state can be dropped, and so can the chosen ones or every state the search and the rule match. Its Actions tab resets the state table or the source tracking.

  Sessions lists pftop's view of the open sessions, searched and filtered by rule the same way. A session opens in a drawer with its ends, its counters and its rule, which opens in the Rules drawer over Sessions.

  Statistics shows pf's info, memory, timeouts, interfaces and rules counters, each tab as a tree searched by name or value.

  Rule lists keep each group open or closed through a search or filter, and when rules before it change.

- c6a8354: Firewall › Log files: the firewall's log (General) and the packet filter's (Plain view), and an Overview that counts the newest filter log entries by action, interface, protocol, address or port, as a donut chart and a table.

  The Live view shows the filter log as it grows, newest first: filtered by field (contains, is, does not contain, is not; all or any of them) and kept in the URL, with host names on request and each entry's fields in a drawer, with a link to its rule. Rows are tinted by action, as upstream's. Filters can be saved as templates on the firewall, shared with upstream's Live view, and chosen, updated or removed again.

- 900b2d6: Firewall › Migration assistant, in the menu while legacy firewall rules or legacy outbound NAT rules are left. Each kind has a tab of numbered steps: back up, keep the anti-lockout rule (firewall rules), export the legacy rules as CSV, import them in Rules or Source NAT, and remove the legacy rules once the imported ones are in place. The removal is confirmed first, and its outcome is told in a dialog.
- b9bc6d8: Firewall NAT: Destination NAT (port forwards), listed after the firewall's own anti-lockout rules. Rules match on several interfaces and redirect to a target address and port; where no target port is set, the list shows the destination port, as upstream does.
- b9bc6d8: Firewall NAT: One-to-One and NPTv6 rules. Rules are grouped by bucket and, optionally, by category. They can be moved by dragging or with "Move here", turned on and off, logged and removed several at a time, and imported and exported as CSV. Each rule has a drawer with its audit and note.
- b9bc6d8: Firewall NAT: Source NAT. Choose the mode (automatic, hybrid, manual or disabled); the list shows the rules that mode puts in force. In automatic mode it shows the firewall's generated rules, read only. Rules have network and port fields that suggest aliases, networks and well-known ports. Network fields now show their placeholder while empty.
- 269d34c: Firewall Rules: the filter rules of all interfaces, the floating ones, or one interface or group, chosen in the page and kept in the URL. Rules are grouped as the firewall evaluates them (generated, floating, group, interface), with the generated and defunct groups closed at first, on NAT too. Each rule shows its kind, action, direction, match and advanced options at a glance; inspect mode adds its statistics. The rule drawer has upstream's sections, its advanced ones in advanced mode, a new rule starts on the interface it is added from, and its source and destination can each be several networks ("any" stands alone).
- 790e6d0: Firewall: the section follows OPNsense's Firewall menu and replaces its mock-up. Settings (Schedules, Normalization, Advanced) shows upstream's forms, disabled, because OPNsense has no API for them; its lists show sample rows. The other pages are listed but not available yet.
- 232c401: Firewall › Shaper: the traffic shaper's pipes, queues and rules, as tabs. Each list shows upstream's columns and switches a record on or off; its drawer has upstream's fields, the advanced ones behind the Advanced switch. Pipes and queues import and export as CSV. All three wait for one apply, and Reset flushes and reloads ipfw after asking.

  The Status tab shows what dummynet runs: each pipe and its queues, with the packets and bytes of the rules that feed them, a queue's share of its pipe, and on request the rules themselves and the flows now active.

- 7673b26: Interfaces › Hostwatch: a Logs tab with hostwatch's log file, searchable and filtered by severity.
- 7d847fa: Interfaces › Netstat: netstat's interface, BPF, memory, netisr, protocol and socket statistics, a tab each, as a searchable tree.
- 3d24ea3: Interfaces › Packet capture: the capture jobs in a list, a new job started from the drawer, and each job's packets in its drawer at normal, medium or high detail, with start, stop, download and remove.
- 51c22b9: Interfaces › Point-to-point: list, add, edit and remove PPPoE, PPTP, L2TP and modem (PPP) links, which the plugin serves in place of the legacy interfaces_ppps.php and interfaces_ppps_edit.php. A modem's form fills in its phone number, APN and credentials from core's database of mobile broadband providers.
- 8734db0: VPN: IPsec Settings and Manual SPD tabs, and the IPsec databases page (SAD and SPD, with Drop) replace their mock-ups.
- 726b327: VPN: OpenVPN Client export replaces its mock-up: export settings per server, and a download for each certificate of the server's CA.

### Patch Changes

- 231f011: Look: status dots, the system status badge and the help button are drawn with Vuetify's own icons and badge. The refresh button shows a spinner while it loads.
- 9cbc317: Look: charts sit side by side from large screens and stack below them; the reporting stat cards use a fixed number of columns per screen size. Plain text that was sent with line breaks (upgrade instructions, package and plugin details, IDS rule metadata, trace route notices, field help) wraps as before. The Power buttons are a little shorter.
- 7ba4b3e: Look: disabled rows fade with Vuetify's own text emphasis. Checkbox, switch and radio labels use Vuetify's default size. Active gateways and WireGuard instances show in bold, and gateway and WireGuard rows link their status descriptions for screen readers, as intended.
- 5ee4b0c: Look: the dashboard's system information labels match the other detail lists (regular weight, muted) instead of bold. The IPv6 settings' router advertisement timeout field is as wide as the other fields.
- 8dd0c17: VPN: OpenVPN copy is clearer and consistent: sentence-case labels, corrected help texts and status columns.
- 58207aa: Routing: the Gateways and Static routes lists can be sorted by any column, and are paged past 25 rows. While managing gateways, dynamic and virtual gateways stay in the list, without a checkbox, instead of being hidden. Expired captive portal vouchers can no longer be chosen by a click on their row.

  Screen readers: in every list with checkboxes, each row's checkbox is named after the row ("Select WAN_GW"), not "Select row", and select-all says whether it chooses the rows on this page or all of them.

- 323b149: Top bar: a notification shows when the firewall has updates or a new major release to install, and links to the update details. When only a newer release is known, which the last update check has not found yet, or when no update check has run since the firewall started, it shows with its own icon. Following it opens Settings > Updates > Status and checks for updates there, unless a firmware job is running. The firewall's update status is read every 15 minutes while the tab is visible, after a firmware job ends and after a reboot; the app itself never checks for updates in the background.

  The system status dot in the top bar is no longer cut off at the edge of its button.

## 0.17.0

### Minor Changes

- a479697: App shell: the logo moves to the navigation rail, which runs the full height. The section navigation collapses into a rail of icons that flies out on hover or focus, instead of disappearing.
- 693d8d7: Authentication: manage authentication servers (list, add, edit, remove) and test a login against a server from the new Servers and Tester tabs of Settings → Authentication.
- a014240: Services: configure Network Time in new Time servers, Settings, GPS and PPS tabs, which the plugin serves in place of the legacy services_ntpd.php, services_ntpd_gps.php and services_ntpd_pps.php.
- 4c767b9: Services: show the status of Network Time, the time servers ntpd talks to and the GPS clock's fix, in new Status and GPS status tabs.

### Patch Changes

- 18848a6: Strict security: saving a setting no longer fails with an unhandled error when the pending-changes file cannot be opened, and then stores nothing that would never be applied. The 10sense configd actions are limited to the `wheel` and `wwwonly` groups.
