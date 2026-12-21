// pf's statistics (`pfctl -s info`, `memory`, `timeouts`, interfaces and
// rules), shown as a tree (`StatisticsTree`).

/** The sections, each a tab of its own, in upstream's order. */
export const statisticsSections = ['info', 'memory', 'timeouts', 'interfaces', 'rules'] as const
export type StatisticsSection = (typeof statisticsSections)[number]
