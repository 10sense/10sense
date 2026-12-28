import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Prints a run's violations, grouped by oracle: of the file it is given, or the last run. */
interface Attachment {
  name: string
  body?: string
}
interface Result {
  status: string
  attachments: Attachment[]
}
interface Spec {
  title: string
  tests: { results: Result[] }[]
}
interface Suite {
  specs?: Spec[]
  suites?: Suite[]
}

const RUNS = join(import.meta.dirname, '..', 'report', 'runs')
/** Named by their start, so the last by name is the newest. */
const newest = () => join(RUNS, readdirSync(RUNS).sort().at(-1)!)
const report = JSON.parse(readFileSync(process.argv[2] ?? newest(), 'utf8')) as Suite

const specs = (suite: Suite): Spec[] => [
  ...(suite.specs ?? []),
  ...(suite.suites ?? []).flatMap(specs),
]

const groups = new Map<string, string[]>()
const counts: Record<string, number> = {}
for (const { title, tests } of specs(report)) {
  const result = tests[0]?.results.at(-1)
  if (!result) continue
  counts[result.status] = (counts[result.status] ?? 0) + 1
  const attachment = result.attachments.find(({ name }) => name === 'violations')
  if (!attachment?.body) {
    if (result.status !== 'passed' && result.status !== 'skipped')
      groups.set('harness: the case did not finish', [
        ...(groups.get('harness: the case did not finish') ?? []),
        title,
      ])
    continue
  }
  const { violations, accepted } = JSON.parse(
    Buffer.from(attachment.body, 'base64').toString()
  ) as Record<'violations' | 'accepted', { oracle: string; detail: string }[]>
  if (accepted.length) counts.accepted = (counts.accepted ?? 0) + 1
  for (const { oracle, detail } of violations) {
    groups.set(oracle, [
      ...(groups.get(oracle) ?? []),
      `${title}\n      ${detail.replaceAll('\n', '\n      ')}`,
    ])
  }
}

console.log(counts)
for (const [oracle, found] of [...groups].sort()) {
  console.log(`\n## ${oracle} (${found.length})`)
  for (const line of found) console.log(`  - ${line}`)
}
