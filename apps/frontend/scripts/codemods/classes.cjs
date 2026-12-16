// Bootstrap utility classes -> Vuetify's, in templates: static `class` and the quoted
// literals in `:class`. Classes with no equivalent (grid, component classes) are listed
// at the end, to convert by hand. Branch-only tooling for the Vuetify migration;
// deleted before the merge.
//   node scripts/codemods/classes.cjs <file.vue>...
const fs = require('fs')

const SAME = {
  'text-body-secondary': 'text-medium-emphasis',
  'text-secondary': 'text-medium-emphasis',
  'text-body-tertiary': 'text-disabled',
  'text-body': 'text-high-emphasis',
  'text-danger': 'text-error',
  'text-danger-emphasis': 'text-error',
  'text-warning-emphasis': 'text-warning',
  small: 'text-body-small',
  'fs-6': 'text-body-large',
  'fs-5': 'text-title-large',
  'fs-4': 'text-headline-small',
  h6: 'text-title-medium',
  h5: 'text-title-large',
  h4: 'text-headline-small',
  h3: 'text-headline-medium',
  'fw-normal': 'font-weight-regular',
  'fw-semibold': 'font-weight-semibold',
  'fw-bold': 'font-weight-bold',
  'visually-hidden': 'd-sr-only',
  'text-nowrap': 'text-no-wrap',
  'font-monospace': 'text-mono',
  'justify-content-between': 'justify-space-between',
  'justify-content-around': 'justify-space-around',
  'border-top': 'border-t',
  'border-bottom': 'border-b',
  'border-start': 'border-s',
  'border-end': 'border-e',
  'bg-body-tertiary': 'bg-surface-light',
  'bg-body': 'bg-surface',
  'start-0': 'left-0',
  'end-0': 'right-0',
  // As the shared cards (SettingsCard): a bordered box, not v-card.
  card: 'border rounded',
  'card-body': 'pa-4',
}
const PATTERNS = [
  [/^align-items-((?:\w+-)?(?:start|end|center|baseline|stretch))$/, 'align-$1'],
  [/^justify-content-((?:\w+-)?(?:start|end|center))$/, 'justify-$1'],
  [/^gap-(\d)$/, 'ga-$1'],
  [/^column-gap-(\d)$/, 'gc-$1'],
  [/^row-gap-(\d)$/, 'gr-$1'],
  [/^([pm])-(\d|auto)$/, '$1a-$2'],
]
/** Bootstrap classes with no Vuetify utility: by hand. */
const MANUAL =
  /^(row|col(-\w+)*|g-\d|row-cols-\d|container|alert(-\w+)?|btn(-\w+)*|badge|text-bg-\w+|form-\w+|list-unstyled|list-inline(-item)?|align-middle|align-text-\w+|lh-\w+|text-reset|border-\d|min-vh-100|visually-hidden-focusable)$/

function mapClass(c) {
  if (SAME[c]) return SAME[c]
  for (const [re, to] of PATTERNS) if (re.test(c)) return c.replace(re, to)
  return c
}
const mapList = (list) => list.replace(/[^\s]+/g, mapClass)

const todo = new Map()
for (const f of process.argv.slice(2)) {
  let s = fs.readFileSync(f, 'utf8')
  const start = s.indexOf('<template')
  const end = s.lastIndexOf('</template>')
  if (start < 0) continue
  let tpl = s.slice(start, end)
  tpl = tpl.replace(/(\sclass=")([^"]*)(")/g, (_, a, list, b) => a + mapList(list) + b)
  tpl = tpl.replace(
    /(\s:class=")([^"]*)(")/g,
    (_, a, expr, b) => a + expr.replace(/'([^']*)'/g, (q, list) => `'${mapList(list)}'`) + b
  )
  for (const m of tpl.matchAll(/\s:?class="([^"]*)"/g))
    for (const c of m[1].match(/[\w-]+/g) || [])
      if (MANUAL.test(c)) todo.set(f, [...(todo.get(f) || []), c])
  s = s.slice(0, start) + tpl + s.slice(end)
  fs.writeFileSync(f, s)
}
if (todo.size) {
  console.log('By hand:')
  for (const [f, cs] of todo) console.log(`${f}: ${[...new Set(cs)].join(' ')}`)
}
