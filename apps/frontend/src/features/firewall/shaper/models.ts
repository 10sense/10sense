import { bool, defineModel, list, option, options, text } from '@/lib/model/schema'

/** A pipe (TrafficShaper.xml `pipes.pipe`), in its dialog's order (dialogPipe.xml). */
export const pipeModel = defineModel({
  enabled: bool(),
  bandwidth: text(),
  bandwidthMetric: option(),
  queue: text(),
  mask: option(),
  buckets: text(),
  scheduler: option(),
  codel_enable: bool(),
  codel_target: text(),
  codel_interval: text(),
  codel_ecn_enable: bool(),
  fqcodel_quantum: text(),
  fqcodel_limit: text(),
  fqcodel_flows: text(),
  pie_enable: bool(),
  delay: text(),
  description: text(),
})

/** A queue (TrafficShaper.xml `queues.queue`), in its dialog's order (dialogQueue.xml). */
export const queueModel = defineModel({
  enabled: bool(),
  pipe: option(),
  weight: text(),
  mask: option(),
  buckets: text(),
  codel_enable: bool(),
  codel_target: text(),
  codel_interval: text(),
  codel_ecn_enable: bool(),
  pie_enable: bool(),
  description: text(),
})

/** A shaper rule (TrafficShaper.xml `rules.rule`), in its dialog's order (dialogRule.xml). */
export const shaperRuleModel = defineModel({
  enabled: bool(),
  sequence: text(),
  interface: option(),
  interface2: option(),
  proto: option(),
  iplen: text(),
  source: list(),
  source_not: bool(),
  src_port: text(),
  destination: list(),
  destination_not: bool(),
  dst_port: text(),
  dscp: options(),
  direction: option(),
  target: option(),
  description: text(),
})
