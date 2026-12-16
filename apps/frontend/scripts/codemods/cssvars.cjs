// Bootstrap's `--bs-*` variables -> Vuetify's theme variables, in styles.
// Prints the ones it has no mapping for. Branch-only tooling for the Vuetify
// migration; deleted before the merge.
//   node scripts/codemods/cssvars.cjs <file>...
const fs = require('fs')

const THEME = { primary: 'primary', success: 'success', warning: 'warning', danger: 'error', info: 'info' }
const MUTED = 'rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity))'
const BORDER = 'rgba(var(--v-border-color), var(--v-border-opacity))'
const NAMES = {
  'secondary-color': MUTED,
  secondary: 'rgba(var(--v-theme-on-surface), var(--v-disabled-opacity))',
  'body-color': 'rgb(var(--v-theme-on-surface))',
  'body-bg': 'rgb(var(--v-theme-surface))',
  'tertiary-bg': 'rgb(var(--v-theme-surface-light))',
  // Bootstrap's grey for a hovered or chosen item, a shade darker than the page.
  'secondary-bg': 'rgba(var(--v-theme-on-surface), 0.08)',
  'border-color': BORDER,
  'border-color-translucent': BORDER,
  'border-width': '1px',
  'border-radius': '4px',
  'border-radius-sm': '2px',
  white: '#fff',
  'body-font-family': 'inherit',
}

function mapName(name) {
  if (NAMES[name]) return NAMES[name]
  if (THEME[name]) return `rgb(var(--v-theme-${THEME[name]}))`
  const m = name.match(/^(\w+)-(bg-subtle|border-subtle|text-emphasis)$/)
  if (m && THEME[m[1]]) {
    const c = `--v-theme-${THEME[m[1]]}`
    return { 'bg-subtle': `rgba(var(${c}), 0.12)`, 'border-subtle': `rgba(var(${c}), 0.4)`, 'text-emphasis': `rgb(var(${c}))` }[m[2]]
  }
  return null
}

const todo = []
for (const f of process.argv.slice(2)) {
  const s = fs.readFileSync(f, 'utf8')
  // `var(--bs-x)` and `var(--bs-x, fallback)`; the fallback goes with it.
  const t = s.replace(/var\(--bs-([\w-]+)(?:,\s*([^()]*))?\)/g, (all, name, fallback) => {
    const mapped = mapName(name)
    if (mapped) return mapped
    if (fallback) return fallback.trim()
    todo.push(`${f}: --bs-${name}`)
    return all
  })
  if (t !== s) fs.writeFileSync(f, t)
}
if (todo.length) console.log('By hand:\n' + todo.join('\n'))
