---
'os-10sense': patch
---

Kea DHCPv4: applying changes now fills in the router, DNS servers, NTP servers and domain name of subnets with "Auto collect option data". Before, a new subnet offered none of them and a changed one kept its old values until the DHCPv4 settings were saved.
