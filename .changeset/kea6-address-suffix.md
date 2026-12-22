---
'os-10sense': minor
---

Kea DHCPv6 reservations can be made in subnets with a dynamic prefix, by an IP address suffix such as `::1` (OPNsense 26.7.12 and later). Adding a reservation from a lease there fills in the suffix. On every OPNsense version, the dynamic prefix setting of an existing subnet can no longer be changed; add a new subnet instead. Values typed in before no longer block a save once they are hidden: a subnet and pools with a dynamic prefix, DNS servers and search domains with auto collected options, and the prefix of a PD pool in a subnet with a dynamic prefix.
