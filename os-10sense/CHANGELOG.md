# os-10sense

## 0.17.0

### Minor Changes

- a479697: App shell: the logo moves to the navigation rail, which runs the full height. The section navigation collapses into a rail of icons that flies out on hover or focus, instead of disappearing.
- 693d8d7: Authentication: manage authentication servers (list, add, edit, remove) and test a login against a server from the new Servers and Tester tabs of Settings → Authentication.
- a014240: Services: configure Network Time in new Time servers, Settings, GPS and PPS tabs, which the plugin serves in place of the legacy services_ntpd.php, services_ntpd_gps.php and services_ntpd_pps.php.
- 4c767b9: Services: show the status of Network Time, the time servers ntpd talks to and the GPS clock's fix, in new Status and GPS status tabs.

### Patch Changes

- 18848a6: Strict security: saving a setting no longer fails with an unhandled error when the pending-changes file cannot be opened, and then stores nothing that would never be applied. The 10sense configd actions are limited to the `wheel` and `wwwonly` groups.
