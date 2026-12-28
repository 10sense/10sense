# os-10sense

## 0.23.0

### Minor Changes

- 94cda25: Report a bug from the top bar: it opens a GitHub issue with the versions and the page already filled in.
- 58c5708: The dashboard has every widget of the OPNsense dashboard and can be edited: widgets can be added, removed, duplicated, moved, resized and configured, and the layout is saved to your OPNsense user, so it is the same in both web interfaces.

### Patch Changes

- 9b7e646: The alias drawer now says when the countries, user groups or aliases to choose from could not be loaded.
- b3dd816: The aliases page now says when the number of table entries could not be loaded, and Refresh updates it.
- 055140b: Apply changes now works on every tab of a page after a reload.
- bcf2968: Captive portal templates no longer show as unused when the zones could not be loaded; the list says why instead, and the template's drawer leaves out "Used by".
- 23fa215: The category filter of firewall rules, NAT and aliases now says when the categories could not be loaded.
- d26a0bf: Certificates no longer show a wrong issuer when the authorities could not be loaded; the list says why instead.
- 2aadd2f: The live firewall log now says when its filter templates or the interface names could not be loaded.
- 08d935c: Forms and views ask again for a list of choices that failed to load, and no longer ask for it twice at once.
- 0c8b6fa: Unbound overrides now say why CSV import and export are not available instead of hiding the buttons.
- fbaa917: The interfaces overview now says when it could not check for changes waiting to be applied.
- aca24ea: The logo lines up with the icons in the navigation rail.
- 59c9135: Error messages about applying settings or controlling a service go away when you try again.
- cc26b68: Host names that could not be looked up are now looked up again after two minutes.
- b482658: Firewall rules and NAT now say when network or port names could not be loaded.
- 4978688: Firewall rules now say when the list of interfaces could not be loaded, and no longer warn that an interface has no rules when that is not known.
- 09ee730: Pressing Save on a form that cannot be saved shows what to correct and goes to the first such field, and an existing record shows it as soon as it opens.
- 89f052a: Intrusion detection, Unbound forwarding and the Dnsmasq tag filter now say when part of the page could not be loaded.
- 5b8d219: Service controls stay visible, but disabled, when the service's status cannot be read.
- 930aa67: Pages ask again for a service's settings that failed to load, and no longer ask for them twice at once.
- 6737382: Pages that depend on the OPNsense version now notice a firmware update without reloading the browser.
- 38e2548: The GIF and GRE drawers now say when the addresses for the local end could not be loaded.
- 30be63f: Creating captive portal vouchers now says when the firewall's answer could not be read.

## 0.22.1

### Patch Changes

- 0f67355: The installed app's icon has more space around the mark on Android and iOS home screens.

## 0.22.0

### Minor Changes

- 9a45ef8: Advanced fields are now grouped in sections that open and close, in every form that had an Advanced switch. A closed section tells how many of its fields differ from their defaults, and opens by itself when one of them has to be corrected. The Advanced switch is gone.
- 9a45ef8: Advanced settings of Unbound, Dnsmasq, Kea, Monit, Intrusion Detection and IPsec are now grouped in sections that open and close.
- 1dc57bf: Lists with bulk actions always show their checkboxes; "Manage" is gone. Choosing a row opens a bar at the bottom with the number of selected rows and what can be done with them. A click on a row still opens it.
- a0b53c8: Whatever fails to load now says why in its own place: the list, chart, card, form or drawer concerned shows the reason instead of its content, whether your account lacks a privilege or the firewall reported an error, and shows its content again as soon as a later load works. The Retry buttons on load errors are gone.
- 6532bbd: A list shows its controls and placeholder rows from the start instead of a grey line, and a table that loads again has a progress line. Forms and drawers show a placeholder while they load, Save shows that it is busy, and the dashboard cards have placeholder lines.
- 0dedb8c: IP addresses look the same in detail views, status tables and tool results, and copy when clicked.
- b949935: Clicking an IP address shows what the firewall knows about it: its device and the aliases that contain it.
- 204c31a: Log pages show the newest entries at the bottom, refresh by themselves, colour entries by severity, and scroll back and search through the whole log.
- 1711ecd: Pages that refresh on their own no longer flicker: a background poll updates the table or chart without dimming it or spinning Refresh (Ping jobs, NTP status and GPS, Monit status, Unbound statistics and overview, packet capture). Polling pauses while the browser tab is hidden and resumes at once when it is shown again.
- b6bb138: Save tells more about a form. It is held while the form has no changes, and reads "Verifying…" in the warning colour while the firewall checks the last edit. It keeps the keyboard focus in every state, and says on hover or focus why a form cannot be saved. A button that does more than save, such as Apply, is not held by an unchanged form.
- cb48672: Leaving a form with unsaved changes now asks "Discard changes?" first, in every drawer and settings tab: on the close button, Escape, a click beside the drawer, the menu, a link to another record and the browser's back button. Cancel still discards at once.

### Patch Changes

- 9a45ef8: Forms: a value that fails one of the model's generated rules shows its message, and no longer keeps Save disabled where the firewall checks the form too. The firewall then decides, so a rule stricter than the firewall cannot hold a valid save. A number field asks touch devices for the digit keyboard by its rule.
- 4934f34: Charts keep their place while they load and when a load fails. A chart's frame has one height from its placeholder to the chart, which follows the frame's width instead of a fixed height. When a load fails the reason floats over the chart, which stays as it was and goes on with the next load that works.
- 9a45ef8: A click beside the drawer no longer discards what was typed into a multi-admin instance, a voucher batch, a captive portal template, a ruleset or an intrusion detection rule. The voucher drawer's fields no longer share ids with the page under it. In the WireGuard peer generator, a message from a rejected save goes once its field is corrected.
- db8c854: Kea DHCPv4: applying changes now fills in the router, DNS servers, NTP servers and domain name of subnets with "Auto collect option data". Before, a new subnet offered none of them and a changed one kept its old values until the DHCPv4 settings were saved.
- 146b840: Made loading more reliable on the authentication tester, crash report and restore pages.
- 4934f34: The firewall log overview shows a picture of its donut chart while it loads.
- 8a9bf1f: Netstat shows its BPF, Memory and Netisr statistics, and the Netstat and firewall Statistics trees start closed.
- 9a45ef8: Cards in a drawer all have the same small heading: the read-only drawers (certificates, backups, updates, activity) no longer use the large page heading.
- e406ae3: IP addresses: the context says what the screen knows
- 7d3d3ea: A short connection drop no longer causes load errors or blocks saving.
- 4b76402: While the firewall is not reachable, every page keeps what it shows instead of failing, and goes on when the firewall answers again. During a restart or shutdown that you asked for, the message says so.
- de618c3: A slow connection is no longer taken for a firewall that is away: the "firewall unreachable" overlay stays off, a request that takes too long says the connection is too slow, and the connection dot in the app bar turns to the warning colour until the connection answers promptly again.
- 9a45ef8: Read-only drawers load and fail the same way: a placeholder while the record loads, and "This entry was not found." when it is not there. The NTP peer and Monit status drawers showed an empty drawer before.
- 9a45ef8: Record drawers check what is typed against the firewall's model as you type, in about 60 more forms (interfaces, routing, DHCP and DNS services, intrusion detection, captive portal, Monit, cron, users, certificates, VPN): a field that needs a value is marked, and a value of the wrong kind shows its message at once. The firewall still decides whether a record is saved. Number fields in these forms ask touch devices for the digit keyboard.
- 3516e1a: Saving a change now shows a confirmation message again on every page, also where the change still has to be applied.
- 9a45ef8: A setting that is hidden because it does not apply, such as the rest of Kea's settings with "Manual config" on, no longer keeps Save disabled.
- 02b4262: Captive portal vouchers now expire at the time chosen when creating them, instead of decades later.
- 02b4262: The captive portal's Vouchers page now shows a voucher server that was just added, without reloading the browser.

## 0.21.0

### Minor Changes

- 2a66e22: Help › License now shows the OPNsense license.
- bc59823: Interfaces › Wireless is no longer sample data. Devices lists, adds, edits, clones, removes and applies wireless devices (OPNsense 26.7.4 and later). Clone device can also make the clone the device that sets the radio for every device on its adapter. Status shows the networks near a device and the stations connected to it, and scans again on request, through the new `tensense/wireless/*` endpoints.

### Patch Changes

- 255e7b9: Point-to-point links: a click beside the drawer no longer closes it while an address is typed but not valid, so the text is not lost.
- e3587ca: An invalid value left in a field that no longer applies no longer blocks Save.
- 6fac15b: The installed app's icon has more room around the logo on Android, iPhone and iPad home screens. To see it in an app that is already installed, remove the app and add it again.
- 462e06b: Change API timeout to 120s for reconfigure calls
- 255e7b9: Firewall rules: a new rule opened from an interface no longer counts as edited before you change anything, so a click beside the drawer closes it.
- 3412752: Focusing a dropdown now selects its current text, so typing starts a new search right away.

## 0.20.0

### Minor Changes

- 3fbaa45: General > Appearance shows the 10sense version, with links to the plugin's details and to GitHub, and switches between the light and dark theme. The theme of the legacy GUI is no longer set here, and the Picture card, which could not be used, is gone.

  General > Identity no longer shows the Setup wizard card, which could not be used either.

- b719d16: Login: the login page shows the real session state, a login opens the dashboard, and a logout or login starts with a fresh page. Passwords are changed in 10sense, also when a change is required at login, through the new `tensense/account/password` endpoint.
- ed66599: Firewall › Settings and Firewall › Schedules follow the pages of OPNsense 27.1. They show sample data until that release, which brings their API.
- aebf63c: The page title starts with the firewall's hostname, so the browser tabs of several firewalls can be told apart. `tensense/session/get` returns it as `hostname`. In multi-admin mode it is the instance's name. The title now ends in `OPNsense` instead of `10sense`.
- 201ca04: Kea DHCPv6 reservations can be made in subnets with a dynamic prefix, by an IP address suffix such as `::1` (OPNsense 26.7.12 and later). Adding a reservation from a lease there fills in the suffix. On every OPNsense version, the dynamic prefix setting of an existing subnet can no longer be changed; add a new subnet instead. Values typed in before no longer block a save once they are hidden: a subnet and pools with a dynamic prefix, DNS servers and search domains with auto collected options, and the prefix of a PD pool in a subnet with a dynamic prefix.
- fbac550: Authentication servers: the Local Database opens, to set the password policy of the local accounts: how long a password stays valid, its minimum length, complexity, and SHA-512 hashing.
- ce36713: A user's OTP seed now comes with a QR code to scan into an authenticator app, which can be downloaded or copied as an image. It shows with the seed: when a stored seed is revealed, or a new one is generated.
- 452db71: Navigation shows only the sections, pages and tabs that the user's privileges allow. So does the top bar with firmware updates and the system status. A page opened by its address without the privilege says so. `tensense/session/get` returns the user's URL patterns as `access`.
- f6f1128: The privileges of a user or group are now picked in a dialog, where they are grouped by area and can be searched, and a whole area can be selected at once. The drawer shows how many are selected in each area.
- 2717334: Navigation on small screens: phones and small tablets have a bar with the main sections at the bottom, and the rest under More. Below 1145 pixels a section's pages open in a drawer over the page, which leaves the page the full width. The button with the section's name in the top bar opens it, and so does choosing a section in the rail.
- 3e7462a: General > Appearance offers six background colours for the top bar, the navigation and the page, to tell the tabs of several firewalls apart. The colour is kept in the browser, together with the theme. The theme button in the top bar now opens a menu with both.
- df26bcc: The web interface can be installed as an app: from the browser's menu on desktops and Android, and with Add to Home Screen on iPhone and iPad. Chrome and Edge only install it over HTTPS with a certificate the device trusts, so not with OPNsense's default self-signed one. Browser tabs and bookmarks show an icon, and the browser's bar follows the light or dark theme. On iPhone and iPad the installed app starts with the logo on the theme's background.

### Patch Changes

- 568b9c2: Captive portal: when saving a login page template or generating vouchers fails, the reason now stays in the form instead of a notification.
- ffd6599: Changing the type of a firewall alias to one that isn't refreshed on a schedule, such as Network(s), now clears its refresh frequency, which OPNsense 26.7.12 would refuse. Host aliases no longer ask for authorization, which only applies to aliases fetched from a URL. Saving an alias that isn't fetched from a URL removes any authorization stored on it, so that one left from an earlier type no longer blocks the save.
- fd0e357: The connection lost overlay now also appears when the firewall stops answering while a page is idle, for example in a browser tab that was in the background, and when saving, applying or a service action fails because of it. It also appears about a second sooner. Before, it stayed away until the page next loaded something.

  Pages that refresh themselves no longer send a request while their last one is still waiting for the firewall. A page whose data the firewall cannot deliver (a 502, 503 or 504 while the firewall itself answers) now says so instead of loading forever. Turning on auto-refresh in the Unbound statistics loads them at once, and they are not refreshed while the browser tab is hidden.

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
