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
 * A list's entry by what it is, not where: an open branch stays the same entry
 * when a refresh adds or drops others. A name can repeat (BPF's interfaces), so
 * its process is part of it, and what still repeats is counted.
 */
function entryKey(name: string, entry: unknown, taken: Set<string>): string {
  const pid = isBranch(entry) && !Array.isArray(entry) ? entry.pid : undefined
  const base = pid === undefined ? name : `${name}:${String(pid)}`
  let key = base
  for (let count = 2; taken.has(key); count++) key = `${base}#${count}`
  taken.add(key)
  return key
}

/** The tree of an answer: an object's or an array's entries are its nodes, in order. */
export function toTree(data: unknown, path = ''): StatisticsNode[] {
  if (!isBranch(data)) return []
  const isList = Array.isArray(data)
  const taken = new Set<string>()
  return Object.entries(data).map(([key, value]): StatisticsNode => {
    const name = isList ? entryName(key, value) : key
    const id = `${path}/${isList ? entryKey(name, value, taken) : key}`
    if (isBranch(value) && Object.keys(value).length > 0) {
      return { value: id, title: name, children: toTree(value, id) }
    }
    const text = isBranch(value) ? '' : valueText(value)
    return { value: id, title: text === '' ? name : `${name}: ${text}` }
  })
}
