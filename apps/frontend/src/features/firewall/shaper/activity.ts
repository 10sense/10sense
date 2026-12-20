import type { ShaperFlow, ShaperStatsItem } from '@shared/zod/firewall/shaper.dto'

/** What passed through a rule, a queue or a pipe. */
export interface Traffic {
  packets: number
  bytes: number
  /** Last used, in seconds since the epoch; 0 for never. */
  accessed: number
}

/** A shaper rule that sends traffic to a queue, and what it sent. */
export interface ActivityRule extends Traffic {
  key: string
  description: string
}

/** A pipe, a queue, or the heading of the queues of no pipe. */
export interface ActivityNode {
  key: string
  kind: ShaperStatsItem['type']
  /** A pipe's number; a queue's as `<pipe>.<queue>`. */
  number: string
  description: string
  /** A pipe's bandwidth, a queue's weight. */
  property: string
  /** A pipe's delay in ms, '' for none. */
  delay: string
  /** A queue's other parameters. */
  params: string
  /** The traffic of its rules (a pipe: of its queues' rules); null for none. */
  traffic: Traffic | null
  /** A queue's part of its pipe's traffic, from 0 to 1. */
  share: { packets: number; bytes: number } | null
  flows: ShaperFlow[]
  rules: ActivityRule[]
}

const none = (): Traffic => ({ packets: 0, bytes: 0, accessed: 0 })

function add(total: Traffic, more: Traffic) {
  total.packets += more.packets
  total.bytes += more.bytes
  total.accessed = Math.max(total.accessed, more.accessed)
}

const anything = (traffic: Traffic) => traffic.packets > 0 || traffic.bytes > 0

/**
 * Upstream's Shaper › Status, as rows: each pipe, then its queues, each with
 * the rules that feed it. Traffic always belongs to a pipe, and may be
 * divided over its queues: a pipe totals its queues' rules, and a queue
 * shows its share of that.
 */
export function shaperActivity(items: readonly ShaperStatsItem[]): ActivityNode[] {
  const pipes = new Map<string, Traffic>()
  for (const item of items) if (item.type === 'pipe') pipes.set(item.id, none())

  const nodes = items.map((item, index): ActivityNode => {
    const rules = item.rules.map(
      (rule, at): ActivityRule => ({
        key: `${index}.${at}`,
        description: rule.description,
        packets: rule.pkts,
        bytes: rule.bytes,
        accessed: rule.accessed_epoch,
      })
    )
    const traffic = none()
    for (const rule of rules) add(traffic, rule)
    const pipe = item.type === 'queue' ? pipes.get(item.id.split('.')[0] ?? '') : undefined
    if (pipe) add(pipe, traffic)
    return {
      key: `${index}`,
      kind: item.type,
      number: item.id,
      description: item.description,
      property: item.type === 'pipe' ? item.bw : item.type === 'queue' ? item.weight : '',
      delay: item.type === 'pipe' && item.delay !== '0' ? item.delay : '',
      params: item.type === 'queue' ? item.queue_params : '',
      traffic: rules.length > 0 ? traffic : null,
      share: null,
      flows: item.flows,
      rules,
    }
  })

  for (const node of nodes) {
    if (node.kind === 'pipe') {
      const traffic = pipes.get(node.number)
      node.traffic = traffic && (anything(traffic) || traffic.accessed) ? traffic : null
    } else if (node.kind === 'queue' && node.traffic && anything(node.traffic)) {
      const pipe = pipes.get(node.number.split('.')[0] ?? '')
      if (pipe)
        node.share = {
          packets: pipe.packets ? node.traffic.packets / pipe.packets : 0,
          bytes: pipe.bytes ? node.traffic.bytes / pipe.bytes : 0,
        }
    }
  }
  return nodes
}
