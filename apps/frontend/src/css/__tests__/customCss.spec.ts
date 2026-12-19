import { globSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { customCssAllowlist, type CustomCss } from './customCss.allowlist'

/**
 * A ratchet on custom CSS (CLAUDE.md, frontend styling ground rule): the
 * counts per file must match the allowlist, which gives the reason for each.
 */
const src = resolve(import.meta.dirname, '../..')

const PATTERNS = {
  deep: /:deep\(/g,
  important: /!important/g,
  // A static style attribute; `:style` (a bound, changing value) is allowed.
  inlineStyle: /(?<![:\w-])style="/g,
} as const

function count(file: string): Omit<CustomCss, 'why'> {
  const text = readFileSync(`${src}/${file}`, 'utf8')
  const counts: Omit<CustomCss, 'why'> = {}
  const style = file.endsWith('.css') ? 1 : (text.match(/<style\b/g) ?? []).length
  if (style) counts.style = style
  for (const [key, pattern] of Object.entries(PATTERNS)) {
    const n = (text.match(pattern) ?? []).length
    if (n) counts[key as keyof typeof PATTERNS] = n
  }
  return counts
}

const found = Object.fromEntries(
  globSync(['**/*.vue', '**/*.css'], { cwd: src })
    .sort()
    .map((file) => [file, count(file)] as const)
    .filter(([, counts]) => Object.keys(counts).length > 0)
)

describe('custom CSS', () => {
  it('is only where the allowlist has it, with a reason', () => {
    const allowed = Object.fromEntries(
      Object.entries(customCssAllowlist).map(([file, entry]) => {
        const { why, ...counts } = entry
        expect(why, file).not.toBe('')
        return [file, counts]
      })
    )
    expect(found).toEqual(allowed)
  })
})
