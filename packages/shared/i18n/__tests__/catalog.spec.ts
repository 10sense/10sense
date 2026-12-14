import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser'
import { i18next } from '../index'
import { keySegmentPattern } from '../keys'
import { looseT } from '../message'

const root = fileURLToPath(new URL('../locales', import.meta.url))

interface Leaf {
  path: string
  value: unknown
}

function walk(node: unknown, path: string[], out: Leaf[], problems: string[]) {
  if (node !== null && typeof node === 'object' && !Array.isArray(node)) {
    const keys = Object.keys(node)
    const sorted = [...keys].sort()
    if (keys.join('\0') !== sorted.join('\0')) {
      problems.push(`keys not sorted under "${path.join('.')}" (run pnpm i18n:sort)`)
    }
    for (const key of keys) {
      if (!keySegmentPattern.test(key))
        problems.push(`bad key segment "${[...path, key].join('.')}"`)
      walk((node as Record<string, unknown>)[key], [...path, key], out, problems)
    }
  } else {
    out.push({ path: path.join('.'), value: node })
  }
}

function checkOther(elements: MessageFormatElement[], path: string, problems: string[]) {
  for (const el of elements) {
    if (el.type === TYPE.plural || el.type === TYPE.select) {
      if (!('other' in el.options)) problems.push(`${path}: plural/select without "other"`)
      for (const option of Object.values(el.options)) checkOther(option.value, path, problems)
    } else if (el.type === TYPE.tag) {
      checkOther(el.children, path, problems)
    }
  }
}

type Kind = 'argument' | 'number' | 'date' | 'select'

interface Collected {
  /** Every ICU argument and the kind of value it needs. */
  args: Map<string, { kind: Kind; options: string[] }>
  /** Literal text that contains a brace, i.e. an escaped `'{'` in the source. */
  braceLiterals: Set<string>
}

function collect(elements: MessageFormatElement[], out: Collected) {
  const add = (name: string, kind: Kind, options: string[] = []) => {
    if (!out.args.has(name)) out.args.set(name, { kind, options })
  }
  for (const el of elements) {
    switch (el.type) {
      case TYPE.literal:
        if (/[{}]/.test(el.value)) out.braceLiterals.add(el.value)
        break
      case TYPE.argument:
        add(el.value, 'argument')
        break
      case TYPE.number:
        add(el.value, 'number')
        break
      case TYPE.date:
      case TYPE.time:
        add(el.value, 'date')
        break
      case TYPE.select:
        add(el.value, 'select', Object.keys(el.options))
        for (const option of Object.values(el.options)) collect(option.value, out)
        break
      case TYPE.plural:
        add(el.value, 'number')
        for (const option of Object.values(el.options)) collect(option.value, out)
        break
      case TYPE.tag:
        collect(el.children, out)
        break
    }
  }
}

/** One dummy value per argument; `pick` chooses which option a select gets. */
function dummies(args: Collected['args'], pick: (options: string[]) => string) {
  const values: Record<string, string | number | Date> = {}
  for (const [name, { kind, options }] of args) {
    values[name] =
      kind === 'number'
        ? 2
        : kind === 'date'
          ? new Date(Date.UTC(2026, 0, 15, 12, 30))
          : kind === 'select'
            ? pick(options)
            : 'value'
  }
  return values
}

const t = looseT(i18next.t.bind(i18next)) as (key: string, params: object) => string

const files = readdirSync(root, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .flatMap((ns) =>
    readdirSync(join(root, ns.name))
      .filter((f) => f.endsWith('.json'))
      .map((f) => ({ name: `${ns.name}/${f}`, ns: ns.name, path: join(root, ns.name, f) }))
  )

describe.each(files)('catalog $name', ({ path, ns }) => {
  const json: unknown = JSON.parse(readFileSync(path, 'utf8'))
  const leaves: Leaf[] = []
  const problems: string[] = []
  walk(json, [], leaves, problems)

  it('has sorted, snake_case keys', () => {
    expect(problems).toEqual([])
  })

  it('has only non-empty string leaves', () => {
    const bad = leaves.filter((l) => typeof l.value !== 'string' || l.value === '')
    expect(bad.map((l) => l.path)).toEqual([])
  })

  it('has valid ICU messages with an "other" branch, (which also rejects i18next `{{x}}` interpolation)', () => {
    const errors: string[] = []
    for (const { path: key, value } of leaves) {
      if (typeof value !== 'string') continue
      // Leftover i18next `{{x}}` interpolation is a parse error at the top level
      // of a message, which the parser below reports. (A literal `{{` check
      // would reject valid ICU such as `one {{name} was removed}`.)
      try {
        checkOther(parse(value), key, errors)
      } catch (e) {
        errors.push(`${key}: ${(e as Error).message}`)
      }
    }
    expect(errors).toEqual([])
  })

  it('renders every message without an unfilled argument', () => {
    const leaked: string[] = []
    for (const { path: key, value } of leaves) {
      if (typeof value !== 'string') continue
      const collected: Collected = { args: new Map(), braceLiterals: new Set() }
      try {
        collect(parse(value), collected)
      } catch {
        continue // reported by the test above
      }
      const picks = [
        () => 'other',
        (options: string[]) => options.find((o) => o !== 'other') ?? 'other',
      ]
      for (const pick of picks) {
        let output = t(key, { ns, lng: 'en', ...dummies(collected.args, pick) })
        // An escaped literal brace is intended: take it out before checking.
        for (const literal of collected.braceLiterals) output = output.split(literal).join('')
        if (output.includes('{') || output.includes('}')) leaked.push(`${key}: ${output}`)
      }
    }
    expect(leaked).toEqual([])
  })
})
