// Generates api/generated/rules/<module>.ts: per write schema of the OpenAPI spec,
// what the firewall validates in its fields, and their defaults (see modelRules.ts).
// Run by `generate`.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { load } from 'js-yaml'

const spec = load(
  readFileSync(
    fileURLToPath(new URL('../../../openapi/opnsense-core.yaml', import.meta.url)),
    'utf8'
  )
)
const out = fileURLToPath(new URL('./generated/rules/', import.meta.url))
const schemas = spec.components.schemas
const refName = (ref) => ref?.replace('#/components/schemas/', '')

/** PHP's regex syntax that JavaScript lacks, rewritten where it has an equivalent. */
const PCRE = [
  [/\\A/g, '^'],
  [/\\[zZ]/g, '$'],
]

/** `/…/i` as a JavaScript regex, or null where it has no equivalent. */
function mask(php) {
  const match = /^\/(.*)\/([a-zA-Z]*)$/s.exec(php)
  if (!match) return null
  let [, source, flags] = match
  if (/[^imsu]/.test(flags)) return null
  for (const [from, to] of PCRE) source = source.replace(from, to)
  try {
    new RegExp(source, flags)
  } catch {
    return null
  }
  return { source, flags }
}

/** The constraint with sibling names as keys of the same rules (`prefix` is the field's path). */
function constraint(raw, prefix) {
  const key = (name) => prefix + name
  const list = (value) => (Array.isArray(value) ? value : value ? [value] : []).map(key)
  switch (raw.type) {
    case 'SetIfConstraint':
      return raw.field ? { type: 'SetIf', field: key(raw.field), check: raw.check ?? '' } : null
    case 'DependConstraint':
      return { type: 'Depend', fields: list(raw.addFields) }
    case 'SetConstraint':
      return { type: 'Set', fields: list(raw.addFields) }
    case 'AllOrNoneConstraint':
      return { type: 'AllOrNone', fields: list(raw.addFields) }
    case 'SingleSelectConstraint':
      return {
        type: 'SingleSelect',
        fields: list(raw.addFields),
        required: ['Y', '1', 'true'].includes(String(raw.isRequired ?? '')),
      }
    case 'ComparedToFieldConstraint':
      return raw.field && raw.operator
        ? { type: 'ComparedTo', field: key(raw.field), operator: raw.operator }
        : null
    default:
      // UniqueConstraint and the like need the other records: the firewall checks them.
      return null
  }
}

function rule(property, prefix) {
  const r = {}
  const type =
    property['x-opnsense-field-type'] ??
    (property.pattern === '^-?[0-9]*$'
      ? 'IntegerField'
      : property.pattern?.startsWith('^-?[0-9]*(')
        ? 'NumericField'
        : undefined)
  // A boolean always has a value; an option's choices come from the firewall at runtime.
  const isBoolean = property.enum?.length === 2 && property.enum.includes('0')
  if (isBoolean) return null
  if (type) r.type = type
  if (property['x-opnsense-required']) r.required = true
  const php = property['x-opnsense-mask']
  if (php) {
    const converted = mask(php)
    if (converted) r.mask = converted
  }
  for (const [ext, name] of [
    ['x-opnsense-minimum', 'min'],
    ['x-opnsense-maximum', 'max'],
  ]) {
    const value = Number(property[ext])
    if (property[ext] !== undefined && Number.isFinite(value)) r[name] = value
  }
  const options = property['x-opnsense-field-options']
  if (options && Object.keys(options).length > 0) r.options = options
  const constraints = (property['x-opnsense-constraints'] ?? [])
    .map((raw) => constraint(raw, prefix))
    .filter(Boolean)
  if (constraints.length > 0) r.constraints = constraints
  return Object.keys(r).length > 0 ? r : null
}

/** The rules of an object schema's fields, nested objects as dotted keys; records are left out. */
function rulesOf(schema, prefix = '', rules = {}) {
  for (const [name, property] of Object.entries(schema.properties ?? {})) {
    if (property.type === 'object' && property.properties) {
      rulesOf(property, `${prefix}${name}.`, rules)
    } else if (property.type !== 'object' && !property.$ref) {
      const r = rule(property, prefix)
      if (r) rules[prefix + name] = r
    }
  }
  return rules
}

/** Defaults that a field's class sets, not the model's XML, so the spec lacks them. */
const TYPE_DEFAULTS = { '.\\CharonLogLevelField': '1' }

/** The defaults of an object schema's fields, keyed as `rulesOf` does. */
function defaultsOf(schema, prefix = '', defaults = {}) {
  for (const [name, property] of Object.entries(schema.properties ?? {})) {
    if (property.type === 'object' && property.properties) {
      defaultsOf(property, `${prefix}${name}.`, defaults)
    } else {
      const value = property.default ?? TYPE_DEFAULTS[property['x-opnsense-field-type']]
      if (value !== undefined) defaults[prefix + name] = String(value)
    }
  }
  return defaults
}

// The write schemas, by the module of the endpoints that post them.
const modules = new Map()
for (const [path, item] of Object.entries(spec.paths)) {
  const body = item.post?.requestBody?.content?.['application/json']?.schema
  for (const property of Object.values(body?.properties ?? {})) {
    const name = refName(property.$ref)
    if (!name?.endsWith('Write')) continue
    const module = path.split('/')[1]
    if (!modules.has(module)) modules.set(module, new Set())
    modules.get(module).add(name)
  }
}

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
let count = 0
for (const [module, names] of [...modules].sort(([a], [b]) => a.localeCompare(b))) {
  const exports = []
  for (const name of [...names].sort()) {
    const rules = rulesOf(schemas[name])
    if (Object.keys(rules).length === 0) continue
    const defaults = defaultsOf(schemas[name])
    const id = name.replace(/Write$/, '')
    exports.push(
      `export const ${id}: ModelRules = ${JSON.stringify(rules, null, 2)}\n`,
      `export const ${id}Defaults: ModelDefaults = ${JSON.stringify(defaults, null, 2)}\n`
    )
    count++
  }
  if (exports.length === 0) continue
  writeFileSync(
    `${out}${module}.ts`,
    `// Generated by api/rules.mjs from the OpenAPI spec. Do not edit.\n` +
      `import type { ModelDefaults, ModelRules } from '../../modelRules'\n\n` +
      exports.join('\n')
  )
}
console.log(`rules: ${count} schemas in ${out}`)
