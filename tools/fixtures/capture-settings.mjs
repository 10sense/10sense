/**
 * Captures the settings section's API answers as test fixtures, with secrets redacted.
 * Read-only: see operations.mjs for the requests it can send. Run by a person, from the
 * repository root, and review the result before committing it:
 *
 *   node tools/fixtures/capture-settings.mjs --dry-run
 *   node tools/fixtures/capture-settings.mjs [--ca-uuid <uuid>] [--cert-uuid <uuid>]
 *                                            [--package <name>] [--out <directory>]
 *
 * The firewall and the API key come from OPNSENSE_* in the environment or .env (--no-dotenv
 * ignores .env). The uuids are of an authority and a certificate to dump: the API can only list
 * those together with their private keys, so the script does not look them up.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { isIP } from 'node:net'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs, parseEnv } from 'node:util'
import { createClient } from './client.mjs'
import { OPERATIONS, isUuid, operationFile, resolvePath } from './operations.mjs'
import { Redactor } from './redact.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))

class UsageError extends Error {}

function readOptions() {
  let values
  try {
    ;({ values } = parseArgs({
      options: {
        'dry-run': { type: 'boolean', default: false },
        'no-dotenv': { type: 'boolean', default: false },
        'ca-uuid': { type: 'string' },
        'cert-uuid': { type: 'string' },
        package: { type: 'string' },
        out: {
          type: 'string',
          default: join(root, 'apps/frontend/src/tests/fixtures/settings'),
        },
      },
    }))
  } catch (error) {
    throw new UsageError(error.message)
  }
  for (const name of ['ca-uuid', 'cert-uuid']) {
    if (values[name] !== undefined && !isUuid(values[name])) {
      throw new UsageError(`--${name} is not a uuid`)
    }
  }
  return values
}

function readConnection(useDotenv) {
  let dotenv = {}
  if (useDotenv) {
    try {
      dotenv = parseEnv(readFileSync(join(root, '.env'), 'utf8'))
    } catch (error) {
      if (error.code !== 'ENOENT') throw new UsageError('Cannot read .env')
    }
  }
  const read = (name) => process.env[name] || dotenv[name]
  const missing = ['OPNSENSE_URL', 'OPNSENSE_API_KEY', 'OPNSENSE_API_SECRET'].filter(
    (name) => !read(name)
  )
  if (missing.length) throw new UsageError(`Set ${missing.join(', ')} in the environment or .env`)
  if (!URL.canParse(read('OPNSENSE_URL'))) throw new UsageError('OPNSENSE_URL is not a URL')
  return {
    url: read('OPNSENSE_URL'),
    key: read('OPNSENSE_API_KEY'),
    secret: read('OPNSENSE_API_SECRET'),
    verify: read('OPNSENSE_TLS_VERIFY') !== 'false',
  }
}

/** What to redact because the script itself knows it. */
function createRedactor({ url, key, secret }) {
  const host = new URL(url).hostname.replace(/^\[|\]$/g, '')
  return new Redactor({
    secrets: [key, secret, Buffer.from(`${key}:${secret}`).toString('base64')],
    hosts: isIP(host) || !host.includes('.') ? [host] : [host, host.split('.')[0]],
  })
}

const label = (op) => `${op.method} /api/${op.path}`

/** Sends the requests. Returns one `{ op, status, note, body }` per operation. */
async function capture(client, options) {
  const answers = new Map()
  const results = []
  for (const op of OPERATIONS) {
    const result = { op, status: null, note: null, body: undefined }
    results.push(result)

    const path = resolvePath(op, answers, options)
    if (!path) {
      result.note = 'skipped: no value for its parameter'
    } else {
      const answer = await client.request(op.method, path, op)
      result.status = answer.status
      if (answer.status === 401) {
        throw new UsageError('The firewall answered 401: check the API key. Nothing was written.')
      }
      if (answer.status === null) result.note = answer.error
      else if (answer.status !== 200) result.note = 'not captured: the answer is an error'
      else if (op.headersOnly) result.body = downloadInfo(answer)
      else {
        try {
          result.body = JSON.parse(answer.text)
          answers.set(op.path, result.body)
        } catch {
          result.note = 'not captured: the answer is not JSON'
        }
      }
    }
    console.log(`${String(result.status ?? '---')}  ${label(op)}${note(result)}`)
  }
  return results
}

const note = (result) => (result.note ? `  (${result.note})` : '')

/** A download's body is never read. Its file name contains the host name. */
function downloadInfo({ status, headers }) {
  const kept = ['content-type', 'content-length', 'pragma', 'expires']
  return {
    status,
    headers: {
      ...Object.fromEntries(kept.filter((k) => k in headers).map((k) => [k, headers[k]])),
      ...('content-disposition' in headers && {
        'content-disposition': 'attachment; filename=config-host.example.invalid-1700000000.xml',
      }),
    },
  }
}

function write(results, redactor, out) {
  const captured = results.filter((result) => result.body !== undefined)
  // Twice: a value learned in the last answer may also appear in the first.
  for (const { op, body } of captured) redactor.redact(body, op.path)

  mkdirSync(out, { recursive: true })
  const index = results.map((result) => {
    const { op, status, body } = result
    const file = operationFile(op)
    let json
    if (body !== undefined) {
      json = `${JSON.stringify(redactor.redact(body, op.path), null, 2)}\n`
      if (redactor.leaks(json)) {
        json = undefined
        result.note = 'withheld: a secret was left after redaction'
        console.error(`WITHHELD  ${label(op)}: a secret was left after redaction`)
      }
    }
    if (json === undefined) rmSync(join(out, file), { force: true })
    else writeFileSync(join(out, file), json)
    return { operation: label(op), status, file: json ? file : null, note: result.note }
  })
  writeFileSync(join(out, 'index.json'), `${JSON.stringify(index, null, 2)}\n`)
  return index.filter((entry) => entry.file).length
}

async function main() {
  const options = readOptions()
  if (options['dry-run']) {
    for (const op of OPERATIONS) console.log(label(op))
    console.log(`\nDry run: ${OPERATIONS.length} requests listed, none sent.`)
    return
  }
  const connection = readConnection(!options['no-dotenv'])
  const results = await capture(createClient(connection), {
    caUuid: options['ca-uuid'],
    certUuid: options['cert-uuid'],
    package: options.package,
  })
  const out = resolve(options.out)
  const count = write(results, createRedactor(connection), out)
  console.log(`\nWrote ${count} fixtures and index.json to ${out}`)
  console.log(
    'Review every file before you commit it. Redaction cannot know every name: look for real\n' +
      'names, descriptions, host names, addresses and anything that looks like a key.'
  )
}

try {
  await main()
} catch (error) {
  // Only messages written here are known not to contain the host or a credential.
  console.error(error instanceof UsageError ? error.message : `Failed: ${error.name}`)
  process.exitCode = 1
}
