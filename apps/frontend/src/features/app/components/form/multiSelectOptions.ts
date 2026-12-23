import type { Option } from '@shared/zod/common.dto'

// The options of a `MultiSelectField`, as its closed forms list them.

/** The options, and after them those of the `values` that the firewall does not offer (any more). */
export function withUnknown(options: Option[], values: string[]): Option[] {
  const known = new Set(options.map((option) => option.value))
  const unknown = new Set(values.filter((value) => !known.has(value)))
  return [...options, ...[...unknown].map((value) => ({ value, label: value }))]
}

/** The name of an option's group; undefined for an option of its own. */
export type GroupOf = (option: Option) => string | undefined

/** A group with its options, or an option of its own; a node of `v-treeview`. */
export interface OptionNode {
  value: string
  title: string
  children?: OptionNode[]
}

/** "Diagnostics: ARP Table" under "Diagnostics" is "ARP Table". */
const titleIn = (group: string, label: string) =>
  (label.startsWith(group) && label.slice(group.length).replace(/^[\s:]+/, '')) || label

/** The options under their groups, each where its first option is. */
export function groupOptions(options: Option[], groupOf: GroupOf): OptionNode[] {
  const nodes: OptionNode[] = []
  const groups = new Map<string, OptionNode[]>()
  for (const option of options) {
    const group = groupOf(option)
    if (!group) {
      nodes.push({ value: option.value, title: option.label })
      continue
    }
    let children = groups.get(group)
    if (!children) {
      children = []
      groups.set(group, children)
      nodes.push({ value: `group:${group}`, title: group, children })
    }
    children.push({ value: option.value, title: titleIn(group, option.label) })
  }
  return nodes
}
