import { formatNumber } from '@/lib/format'

// Statistics as the firewall answers them (pfctl's, netstat's): nested names
// and values, shown as a tree as upstream's treeview pages do.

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

/** A list's entry by its own name, as upstream's trees have it; without one, by its number. */
function entryName(index: string, entry: unknown): string {
  if (!isBranch(entry) || Array.isArray(entry)) return index
  const name = entry.name ?? entry['interface-name']
  return typeof name === 'string' && name !== '' ? name : index
}

/**
 * The tree of an answer: an object's or an array's entries are its nodes, in
 * order. Ids are numbered in a list, as its names repeat.
 */
export function toTree(data: unknown, path = ''): StatisticsNode[] {
  if (!isBranch(data)) return []
  return Object.entries(data).map(([key, value]): StatisticsNode => {
    const id = `${path}/${key}`
    const name = Array.isArray(data) ? entryName(key, value) : key
    if (isBranch(value) && Object.keys(value).length > 0) {
      return { value: id, title: name, children: toTree(value, id) }
    }
    const text = isBranch(value) ? '' : valueText(value)
    return { value: id, title: text === '' ? name : `${name}: ${text}` }
  })
}
