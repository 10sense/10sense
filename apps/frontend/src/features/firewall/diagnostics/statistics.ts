import { formatNumber } from '@/lib/format'

// pf's statistics (`pfctl -s info`, `memory`, `timeouts`, interfaces and
// rules), as the firewall answers them: nested names and values, shown as a
// tree as upstream's Diagnostics › Statistics does.

/** The sections, each a tab of its own, in upstream's order. */
export const statisticsSections = ['info', 'memory', 'timeouts', 'interfaces', 'rules'] as const
export type StatisticsSection = (typeof statisticsSections)[number]

/** A node of `v-treeview`: a name with what is under it, or a name and its value. */
export interface StatisticsNode {
  /** Its path from the top, unique in the tree. */
  value: string
  /** The name; a leaf's is "name: value", so a search matches either. */
  title: string
  children?: StatisticsNode[]
}

const isBranch = (value: unknown): value is Record<string, unknown> | unknown[] =>
  typeof value === 'object' && value !== null

function valueText(value: unknown): string {
  if (typeof value === 'number') return formatNumber(value)
  if (value === null || value === undefined) return ''
  return String(value)
}

/** The tree of an answer: an object's or an array's entries are its nodes, in order. */
export function toTree(data: unknown, path = ''): StatisticsNode[] {
  if (!isBranch(data)) return []
  return Object.entries(data).map(([name, value]): StatisticsNode => {
    const id = `${path}/${name}`
    if (isBranch(value) && Object.keys(value).length > 0) {
      return { value: id, title: name, children: toTree(value, id) }
    }
    const text = isBranch(value) ? '' : valueText(value)
    return { value: id, title: text === '' ? name : `${name}: ${text}` }
  })
}
