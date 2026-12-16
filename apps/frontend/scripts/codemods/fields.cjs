// `:error="errors.x"` -> `name="x"` on the field wrappers, which then read their
// message, required and valid state from the form's checks (`useFormChecks`).
// Drops `errors` from a slot's or a destructuring's names when nothing else uses it.
// Only for files whose `errors` are the form's checks (SettingsForm's slot, useRecordDrawer).
// Branch-only tooling for the Vuetify migration; deleted before the merge.
//   node scripts/codemods/fields.cjs <file.vue>...
const fs = require('fs')

const FIELDS = [
  'CheckField',
  'FieldFrame',
  'InterfacesField',
  'MultiSelectField',
  'SelectField',
  'TagSelectField',
  'TextAreaField',
  'TextField',
]
const open = new RegExp(`<(${FIELDS.join('|')})\\b((?:[^>"]|"[^"]*")*)>`, 'g')

/** `{ a, errors, b }` -> `{ a, b }`. */
const dropName = (list) =>
  list
    .split(',')
    .map((n) => n.trim())
    .filter((n) => n && n !== 'errors')
    .join(', ')

for (const f of process.argv.slice(2)) {
  let s = fs.readFileSync(f, 'utf8')
  const before = s
  s = s.replace(open, (all, tag, attrs) =>
    `<${tag}${attrs.replace(/:error="errors\.(\w+)"/g, 'name="$1"')}>`
  )
  if (!/\berrors\b/.test(s.replace(/#default="\{[^}]*\}"/g, ''))) {
    s = s.replace(/#default="\{([^}]*)\}"/g, (all, names) => `#default="{ ${dropName(names)} }"`)
  }
  // `const { draft, errors, save } = ...`: only when `errors` is not used elsewhere.
  if ((s.match(/\berrors\b/g) || []).length === 1) {
    s = s.replace(/const \{([^}]*\berrors\b[^}]*)\} =/, (all, names) => `const { ${dropName(names)} } =`)
  }
  if (s !== before) fs.writeFileSync(f, s)
}
