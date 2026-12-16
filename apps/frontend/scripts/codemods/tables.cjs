// BVN table tags -> `v-table` and plain cells. `BTableSimple`'s `small` and
// `responsive` go (density comes from the defaults, `v-table` scrolls itself),
// `table-class` becomes `class`, and an `aria-label` becomes a hidden caption:
// `v-table` puts its attributes on its wrapper, not on the `<table>`.
// Then removes the names a file no longer uses from its 'bootstrap-vue-next' import.
// Branch-only tooling for the Vuetify migration; deleted before the merge.
//   node scripts/codemods/tables.cjs <file.vue>...
const fs = require('fs')

const CELLS = { BThead: 'thead', BTbody: 'tbody', BTfoot: 'tfoot', BTr: 'tr', BTh: 'th', BTd: 'td' }
const ATTRS = '((?:[^>"]|"[^"]*")*)'

/** Drops names a file no longer refers to from its BVN import. */
function pruneImport(s) {
  return s.replace(/^import \{([^}]*)\} from 'bootstrap-vue-next'\n/m, (all, names) => {
    const rest = s.replace(all, '')
    const kept = names
      .split(',')
      .map((n) => n.trim())
      .filter((n) => n && new RegExp(`\\b${n.replace(/^type /, '')}\\b`).test(rest))
    return kept.length ? `import { ${kept.join(', ')} } from 'bootstrap-vue-next'\n` : ''
  })
}

for (const f of process.argv.slice(2)) {
  let s = fs.readFileSync(f, 'utf8')
  const before = s
  for (const [from, to] of Object.entries(CELLS)) {
    s = s.replace(new RegExp(`<${from}\\b`, 'g'), `<${to}`)
    s = s.replace(new RegExp(`</${from}(\\s*)>`, "g"), `</${to}$1>`)
  }
  s = s.replace(new RegExp(`<BTableSimple\\b${ATTRS}>`, 'g'), (all, attrs) => {
    const ws = (attrs.match(/(\n\s*)\S/) || [, ' '])[1]
    const indent = ws.replace(/^\n/, '')
    let caption = ''
    attrs = attrs.replace(/\s+(small|responsive|hover|striped)(?=[\s/]|$)/g, '')
    attrs = attrs.replace(/(\s)table-class="/, '$1class="')
    attrs = attrs.replace(/\s+:aria-label="([^"]*)"/, (m, expr) => {
      caption = `\n${indent}<caption class="d-sr-only">{{ ${expr} }}</caption>`
      return ''
    })
    // Two `class` attributes (its own and `table-class`) become one.
    const classes = [...attrs.matchAll(/\sclass="([^"]*)"/g)].map((m) => m[1])
    if (classes.length > 1) {
      attrs = attrs.replace(/\s+class="[^"]*"/g, '')
      attrs = attrs.replace(/(\s*)$/, `${ws}class="${classes.join(' ')}"$1`)
    }
    return `<v-table${attrs}>${caption}`
  })
  s = s.replace(/<\/BTableSimple(\s*)>/g, '</v-table$1>')
  if (s !== before) fs.writeFileSync(f, pruneImport(s))
}
