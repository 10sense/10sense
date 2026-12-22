---
'os-10sense': minor
---

Kea DHCPv6 reservations can be made in subnets with a dynamic prefix, by an IP address suffix such as `::1` (OPNsense 26.7.12 and later). Adding a reservation from a lease there fills in the suffix. On every OPNsense version, the dynamic prefix setting of an existing subnet can no longer be changed; add a new subnet instead. Turning on the dynamic prefix of a new subnet no longer fails over a subnet or pools typed in before.
