// BButton -> v-btn, and the same props on ConfirmingButton. Branch-only tooling for
// the Vuetify migration; deleted before the merge.
//   node scripts/codemods/buttons.cjs [--tags=BButton,ConfirmingButton] <file.vue>...
// Prints what it could not map (dynamic variants), to convert by hand.
const fs = require('fs')

const SOLID = {
  primary: 'primary',
  success: 'success',
  danger: 'error',
  warning: 'warning',
  info: 'info',
  dark: 'grey-darken-3',
  light: 'grey-lighten-3',
}
const SIZES = { sm: 'small', lg: 'large' }

/** Bootstrap variant -> v-btn attributes. */
function mapVariant(v) {
  if (!v || v === 'secondary') return 'variant="tonal"'
  if (v === 'link') return 'variant="text"'
  if (SOLID[v]) return `color="${SOLID[v]}" variant="flat"`
  const outline = v.match(/^outline-(\w+)$/)
  if (outline)
    return outline[1] === 'secondary'
      ? 'variant="outlined"'
      : `color="${SOLID[outline[1]]}" variant="outlined"`
  throw new Error('variant ' + v)
}

/** `:variant="a ? 'x' : 'y'"` with only solid colours -> `:color="a ? 'x2' : 'y2'" variant="flat"`. */
function mapDynamic(expr) {
  const literals = [...expr.matchAll(/'([\w-]+)'/g)].map((m) => m[1])
  if (!literals.length || !literals.every((l) => SOLID[l])) return null
  return `:color="${expr.replace(/'([\w-]+)'/g, (_, l) => `'${SOLID[l]}'`)}" variant="flat"`
}

const args = process.argv.slice(2)
const tagsArg = args.find((a) => a.startsWith('--tags='))
const tags = tagsArg ? tagsArg.slice(7).split(',') : ['BButton']
const files = args.filter((a) => !a.startsWith('--'))
const todo = []
for (const f of files) {
  let s = fs.readFileSync(f, 'utf8')
  const before = s
  for (const tag of tags) {
    const open = new RegExp(`<${tag}\\b((?:[^>"]|"[^"]*")*)>`, 'g')
    s = s.replace(open, (all, attrs) => {
      const name = tag === 'BButton' ? 'v-btn' : tag
      // The new attributes take the place of `variant`, or go last.
      const MARK = '\u0000'
      let add = null
      attrs = attrs.replace(
        /(\s+)variant="([\w-]+)"/,
        (_, ws, v) => ((add = [ws, mapVariant(v)]), MARK)
      )
      attrs = attrs.replace(/(\s+):variant="([^"]*)"/, (m, ws, expr) => {
        const mapped = mapDynamic(expr)
        if (!mapped) return (todo.push(`${f}: ${tag} :variant="${expr}"`), m)
        return ((add = [ws, mapped]), MARK)
      })
      attrs = attrs.replace(/(\s+)size="(sm|lg)"/, (_, ws, v) => `${ws}size="${SIZES[v]}"`)
      attrs = attrs.replace(/\s+:?loading-(text|fill)(="[^"]*")?/g, '')
      const dynamicLeft = /\s:variant=/.test(attrs)
      if (!add && !dynamicLeft) {
        const ws = (attrs.match(/(\n\s*)\S/) || [, ' '])[1]
        add = [ws, mapVariant(null)]
        attrs = attrs.replace(/(\s*\/?)$/, MARK + '$1')
      }
      if (add) {
        const [ws, text] = add
        const parts = text.split(/ (?=[:\w-]+=)/)
        attrs = attrs.replace(MARK, parts.map((a) => ws + a).join(''))
      }
      return `<${name}${attrs}>`
    })
    if (tag === 'BButton') s = s.replace(/<\/BButton(\s*)>/g, '</v-btn$1>')
  }
  if (tags.includes('BButton') && s !== before) {
    s = s.replace(/^(import \{)([^}]*)(\} from 'bootstrap-vue-next'\n)/m, (all, a, names, b) => {
      const rest = names
        .split(',')
        .map((n) => n.trim())
        .filter((n) => n && n !== 'BButton' && !/^type ButtonVariant$/.test(n))
      return rest.length ? `${a} ${rest.join(', ')} ${b}` : ''
    })
  }
  if (s !== before) fs.writeFileSync(f, s)
}
if (todo.length) console.log('By hand:\n' + todo.join('\n'))
