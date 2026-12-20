---
'os-10sense': minor
---

Firewall › Shaper: the traffic shaper's pipes, queues and rules, as tabs. Each list shows upstream's columns and switches a record on or off; its drawer has upstream's fields, the advanced ones behind the Advanced switch. Pipes and queues import and export as CSV. All three wait for one apply, and Reset flushes and reloads ipfw after asking.

The Status tab shows what dummynet runs: each pipe and its queues, with the packets and bytes of the rules that feed them, a queue's share of its pipe, and on request the rules themselves and the flows now active.
