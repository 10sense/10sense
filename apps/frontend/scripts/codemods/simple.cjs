// The simple BVN components -> Vuetify. Branch-only tooling for the Vuetify migration;
// deleted before the merge.
//   node scripts/codemods/simple.cjs <file.vue>...
//
// - BBadge -> v-status-chip (a VChip alias: its look is in the defaults); `variant`
//   -> `color` (`danger` -> `error`, `secondary` none), a dynamic one through
//   `severityColor`; `pill` goes.
// - BSpinner -> v-spinner (a VProgressCircular alias); `label` -> `aria-label`; `small` goes.
// - BPlaceholder -> v-skeleton-loader type="text"; `animation` goes.
// - BLink -> router-link (`to`) or a (`href`).
// - BForm -> v-form; `novalidate` goes (v-form sets it).
// Prints the files that need `severityColor` imported, and what it leaves by hand.
const fs = require('fs')

const ATTRS = '((?:[^>"]|"[^"]*")*?)'
const STATIC = { danger: 'error', secondary: null }
const todo = []

/** Renames a tag's opening and closing tags, and maps its attributes. */
function rename(s, from, to, mapAttrs) {
  s = s.replace(new RegExp(`<${from}\\b${ATTRS}(\\s*/?)>`, 'g'), (all, attrs, end) => `<${to}${mapAttrs(attrs)}${end}>`)
  return s.replace(new RegExp(`</${from}(\\s*)>`, 'g'), `</${to}$1>`)
}

for (const f of process.argv.slice(2)) {
  let s = fs.readFileSync(f, 'utf8')
  const before = s
  let needsColor = false
  s = rename(s, 'BBadge', 'v-status-chip', (a) =>
    a
      .replace(/(\s)variant="([\w-]+)"/, (m, ws, v) => {
        const c = v in STATIC ? STATIC[v] : v
        return c ? `${ws}color="${c}"` : ''
      })
      .replace(/(\s):variant="([^"]*)"/, (m, ws, expr) => ((needsColor = true), `${ws}:color="severityColor(${expr})"`))
      .replace(/\s+pill(?=[\s/]|$)/, '')
  )
  s = rename(s, 'BSpinner', 'v-spinner', (a) =>
    a.replace(/\s+small(?=[\s/]|$)/, '').replace(/(\s)(:?)label="/, '$1$2aria-label="')
  )
  s = rename(s, 'BPlaceholder', 'v-skeleton-loader', (a) =>
    `${a.replace(/\s+animation="[^"]*"/, '')} type="text"`
  )
  s = s.replace(new RegExp(`<BLink\\b${ATTRS}>([\\s\\S]*?)</BLink(\\s*)>`, 'g'), (all, attrs, body, ws) => {
    const tag = /\s:?to=/.test(attrs) ? 'router-link' : /\s:?href=/.test(attrs) ? 'a' : null
    if (!tag) return todo.push(`${f}: BLink without to or href`), all
    return `<${tag}${attrs}>${body}</${tag}${ws}>`
  })
  s = rename(s, 'BForm', 'v-form', (a) => a.replace(/\s+novalidate(?=[\s/]|$)/, ''))
  if (s === before) continue
  // Names the file no longer uses leave its BVN import.
  s = s.replace(/^import \{([^}]*)\} from 'bootstrap-vue-next'\n/m, (all, names) => {
    const rest = s.replace(all, '')
    const kept = names
      .split(',')
      .map((n) => n.trim())
      .filter((n) => n && new RegExp(`\\b${n.replace(/^type /, '')}\\b`).test(rest))
    return kept.length ? `import { ${kept.join(', ')} } from 'bootstrap-vue-next'\n` : ''
  })
  if (needsColor && !/\bseverityColor\b.*from/.test(s)) todo.push(`${f}: import severityColor`)
  fs.writeFileSync(f, s)
}
if (todo.length) console.log('By hand:\n' + todo.join('\n'))
