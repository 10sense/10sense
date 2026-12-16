// LegacyDataTable callers -> DataTable (v-data-table). Branch-only tooling for the
// Vuetify migration; deleted before the merge.
//   node scripts/codemods/datatables.cjs <file.vue>...
//
// - Columns: `id`/`label` -> `key`/`title`; `unsortable: true` -> `sortable: false`;
//   `fixed` goes (the row header is always shown); `value: (r) => r.<key>` goes, as
//   Vuetify reads the field by its key.
// - `useDataTable({ rows, columns, rowKey })` -> `useColumns(columns)`, and the
//   DataTable gets `headers`, `items` and `item-value`.
// - The `#cell` chain -> `#item.<key>` slots for cells with markup. A `<th scope="row">`
//   makes its column the row header; a cell's static `class` goes to `cellProps`.
// - The "no matches" `#empty` slot goes: DataTable shows it.
// Prints what it leaves by hand.
const fs = require('fs')

const todo = []
const say = (f, what) => todo.push(`${f}: ${what}`)

/** The end of a balanced `[`/`(`/`{` group starting at `i`. */
function closeOf(s, i) {
  const open = s[i]
  const close = { '[': ']', '(': ')', '{': '}' }[open]
  let depth = 0
  for (let j = i; j < s.length; j++) {
    const c = s[j]
    if (c === "'" || c === '"' || c === '`') {
      j = s.indexOf(c, j + 1)
      continue
    }
    if (c === open) depth++
    else if (c === close && --depth === 0) return j
  }
  return -1
}

/** The top-level object literals of an array literal's text. */
function objectsOf(arrayText) {
  const out = []
  for (let i = 0; i < arrayText.length; i++) {
    if (arrayText[i] === '{') {
      const j = closeOf(arrayText, i)
      out.push([i, j + 1])
      i = j
    }
  }
  return out
}

/** The template's `<template #cell="...">` block: its props and cells. */
function cellBlock(s) {
  const m = /<template #cell="\{([^}]*)\}">/.exec(s)
  if (!m) return null
  const end = s.indexOf('\n        </template>', m.index)
  // The block's own closing tag: the first `</template>` at its indentation.
  const indent = s.slice(s.lastIndexOf('\n', m.index) + 1, m.index)
  const close = s.indexOf(`\n${indent}</template>`, m.index)
  const body = s.slice(m.index + m[0].length, close)
  const names = Object.fromEntries(
    m[1].split(',').map((p) => {
      const [k, v] = p.split(':').map((x) => x.trim())
      return [k, v ?? k]
    })
  )
  return {
    start: m.index,
    end: close + `\n${indent}</template>`.length,
    body,
    names,
    indent,
    unused: end,
  }
}

for (const f of process.argv.slice(2)) {
  let s = fs.readFileSync(f, 'utf8')

  // Columns.
  const colsAt = s.search(/const columns = computed\(\(\): DataColumn<[^>]*>\[\] => \[/)
  if (colsAt < 0) {
    say(f, 'no columns found')
    continue
  }
  const arrStart = s.indexOf('[', s.indexOf('=> [', colsAt) + 2)
  const arrEnd = closeOf(s, arrStart)
  const arr = s.slice(arrStart, arrEnd + 1)
  const columns = objectsOf(arr).map(([a, b]) => {
    const text = arr.slice(a, b)
    const key = (text.match(/\bid: '([\w-]+)'/) || [])[1]
    const value = text.match(/\bvalue: \((\w+)\) => \1\.(\w+)(?=\s*(?:,|\}$))/) || []
    return { a, b, text, key, plainField: value[2] }
  })
  if (columns.some((c) => !c.key)) say(f, 'a column without a literal id')

  // Cells.
  const block = cellBlock(s)
  const cells = []
  if (!block) say(f, 'no #cell block')
  else {
    const rowName = block.names.row
    const toName = block.names.to
    const re = /<(th|td)\b((?:[^>"]|"[^"]*")*)>([\s\S]*?)<\/\1\s*>/g
    const seen = new Set()
    let m
    while ((m = re.exec(block.body))) {
      const [, tag, attrs, content] = m
      let key = (attrs.match(/v-(?:else-)?if="id === '([\w-]+)'"/) || [])[1]
      if (!key && /\sv-else(\s|$)/.test(attrs)) key = '__else'
      if (!key) {
        say(f, `cell without an id test: <${tag}${attrs.slice(0, 60)}>`)
        continue
      }
      const rest = attrs
        .replace(/\s*v-(?:else-)?if="id === '[\w-]+'"/, '')
        .replace(/\s*v-else\b/, '')
        .replace(/\s*scope="row"/, '')
      const cls = (rest.match(/\sclass="([^"]*)"/) || [])[1]
      const other = rest.replace(/\s*class="[^"]*"/, '').trim()
      if (other) say(f, `cell ${key} keeps attributes by hand: ${other}`)
      cells.push({
        key,
        rowHeader: tag === 'th' && /scope="row"/.test(attrs),
        cls,
        content: content.trim(),
        rowName,
        toName,
      })
      seen.add(key)
    }
    const left = columns.filter((c) => !seen.has(c.key))
    const other = cells.find((c) => c.key === '__else')
    if (other) {
      if (left.length === 1) other.key = left[0].key
      else say(f, `v-else cell for ${left.length} columns: ${left.map((c) => c.key).join(', ')}`)
    }
  }

  // Rewrite the columns.
  let newArr = arr
  for (const c of [...columns].reverse()) {
    const cell = cells.find((x) => x.key === c.key)
    let t = c.text
    t = t.replace(/\bid: '/, "key: '").replace(/\blabel: /, 'title: ')
    t = t.replace(/\bunsortable: true/, 'sortable: false')
    t = t.replace(/,?\s*\bfixed: true/, '')
    // The field itself, read by its key: no value.
    if (c.plainField && c.plainField === c.key)
      t = t.replace(/\s*value: \((\w+)\) => \1\.\w+(?=\s*(?:,|\}$))\s*,?/, ' ')
    const extra = []
    if (cell?.rowHeader) extra.push('rowHeader: true')
    if (cell?.cls) extra.push(`cellProps: { class: '${cell.cls}' }`)
    if (extra.length) t = t.replace(/\s*\}$/, (end) => `, ${extra.join(', ')}${end}`)
    t = t
      .replace(/,\s*,/g, ',')
      .replace(/\{\s*,/, '{ ')
      .replace(/,\s*\}$/, ' }')
    newArr = newArr.slice(0, c.a) + t + newArr.slice(c.b)
  }
  s = s.slice(0, arrStart) + newArr + s.slice(arrEnd + 1)

  // useDataTable -> useColumns.
  const ud = /const table = useDataTable(?:<\w+>)?\(\{([\s\S]*?)\}\)\n/.exec(s)
  let rowsExpr = 'rows'
  let itemValue = 'id'
  if (ud) {
    const opts = ud[1]
    rowsExpr = (opts.match(/\brows: ([^,]+?)(?:,|$)/) || [, 'rows'])[1].trim()
    rowsExpr = rowsExpr.replace(/^\(\) => /, '').replace(/^computed\(\(\) => (.*)\)$/, '$1')
    const key = opts.match(/rowKey: (?:\((\w+)\) => \1\.(\w+)|\(\{ (\w+) \}\) => \3)/)
    if (key) itemValue = key[2] || key[3]
    else say(f, 'rowKey by hand: ' + opts)
    if (/server:/.test(opts)) say(f, 'paged by the firewall: by hand')
    s = s.replace(ud[0], 'const table = useColumns(columns)\n')
  } else say(f, 'no useDataTable call')
  s = s.replace(
    /import \{ useDataTable, type DataColumn \} from '@\/features\/app\/components\/table\/useDataTable'/,
    "import { useColumns, type DataColumn } from '@/features/app/components/table/useColumns'"
  )
  s = s.replace(
    /import (\w+) from '@\/features\/app\/components\/table\/LegacyDataTable\.vue'/,
    (all, name) =>
      name === 'DataTable'
        ? "import DataTable from '@/features/app/components/table/DataTable.vue'"
        : (say(f, `LegacyDataTable imported as ${name}`), all)
  )

  // The cells -> item slots.
  if (block) {
    const blk = cellBlock(s)
    const slots = cells
      .filter((c) => c.key !== '__else')
      .filter((c) => {
        const col = columns.find((x) => x.key === c.key)
        // The column's own value, shown as text: Vuetify shows it.
        const plain =
          c.content === `{{ ${c.rowName}.${c.key} }}` ||
          (col?.plainField && c.content === `{{ ${c.rowName}.${col.plainField} }}`)
        return !plain
      })
      .map((c) => {
        const props = [`item${c.rowName === 'item' ? '' : ': ' + c.rowName}`]
        if (c.toName && new RegExp(`\\b${c.toName}\\b`).test(c.content))
          props.push(c.toName === 'to' ? 'to' : `to: ${c.toName}`)
        return `${blk.indent}<template #item.${c.key}="{ ${props.join(', ')} }">\n${blk.indent}  ${c.content}\n${blk.indent}</template>`
      })
    s = s.slice(0, blk.start) + slots.join('\n').replace(/^\s+/, '') + s.slice(blk.end)
  }
  // "No matches" is DataTable's own.
  s = s.replace(
    /\n\s*<template #empty>\s*<EmptyState\s+v-if="\w+"\s+:text="\$t\('[\w.]+'\)"\s*\/>\s*<\/template>/,
    ''
  )
  if (!/<EmptyState\b/.test(s)) s = s.replace(/import EmptyState from '[^']+'\n/, '')

  // The DataTable's own props.
  // Prettier lays the attributes out.
  s = s.replace(
    /(<DataTable\b[\s\S]*?):table="table"/,
    `$1:headers="table.headers" :items="${rowsExpr}" item-value="${itemValue}"`
  )
  fs.writeFileSync(f, s)
}
if (todo.length) console.log('By hand:\n' + todo.join('\n'))
