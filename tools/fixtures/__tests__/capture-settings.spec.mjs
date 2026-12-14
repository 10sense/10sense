import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createClient } from '../client.mjs'
import { OPERATIONS, assertAllowed, operationFile, resolvePath } from '../operations.mjs'
import { Redactor } from '../redact.mjs'

const script = fileURLToPath(new URL('../capture-settings.mjs', import.meta.url))

const UUID = '11111111-2222-4333-8444-555555555555'
const CAREF = '0123456789abc'
const KEY = 'stubApiKey+0123456789/ABCDEFGHIJKLMNOPQRSTUVWXYZ=='
const SECRET = 'stubApiSecret+9876543210/ZYXWVUTSRQPONMLKJIHG=='
const PRIVATE_PEM = '-----BEGIN PRIVATE KEY-----\nMIIEvTopSecretBody\n-----END PRIVATE KEY-----\n'

const listen = (server) => new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const urlOf = (server) => `http://127.0.0.1:${server.address().port}`
const credentials = { key: KEY, secret: SECRET, verify: true }

describe('allow-list', () => {
  const CHANGING =
    /^(add|set|del|delete|toggle|reconfigure|start|stop|restart|reset|check|install|remove|reinstall|lock|unlock|sync|resync|revert|activate|factory|generate|new|upload|reboot|poweroff|update|upgrade|flush|probe|audit|clear)$/

  test('holds no state-changing operation', () => {
    for (const op of OPERATIONS) {
      const action = op.path.split('/')[2]
      for (const word of action.split('_')) assert.doesNotMatch(word, CHANGING, op.path)
    }
  })

  test('holds exactly the three read-only POSTs', () => {
    const posts = OPERATIONS.filter((op) => op.method !== 'GET')
    assert.deepEqual(posts.map((op) => `${op.method} ${op.path}`).sort(), [
      'POST core/firmware/details/{package}',
      'POST core/firmware/license/{package}',
      'POST syslog/service/stats',
    ])
  })

  test('holds nothing that returns a private key or has a side effect', () => {
    const paths = OPERATIONS.map((op) => op.path)
    for (const path of [
      'trust/ca/search',
      'trust/ca/get/{uuid}',
      'trust/cert/search',
      'trust/cert/get/{uuid}',
      'auth/user/new_otp_seed',
      'core/firmware/info',
      'core/firmware/running',
    ]) {
      assert.ok(!paths.includes(path), path)
    }
    const download = OPERATIONS.find((op) => op.path.startsWith('core/backup/download'))
    assert.equal(download.headersOnly, true)
  })

  test('gives every operation its own file', () => {
    assert.equal(new Set(OPERATIONS.map(operationFile)).size, OPERATIONS.length)
  })

  test('accepts listed requests', () => {
    assertAllowed('GET', 'core/hasync/get')
    assertAllowed('GET', `auth/user/get/${UUID}`)
    assertAllowed('GET', `core/tunables/get_item/${'0123456789abcdef'.repeat(2)}`)
    assertAllowed('POST', 'core/firmware/license/opnsense')
    assertAllowed('GET', 'core/backup/diff/this/config-1700000001.5.xml/config-1700000000.xml')
  })

  test('asks only for a package that the firewall can address', () => {
    const op = OPERATIONS.find(({ path }) => path === 'core/firmware/details/{package}')
    const status = { all_packages: { 'libc++': {}, nginx: {} } }
    const answers = new Map([['core/firmware/status', status]])
    assert.equal(resolvePath(op, answers, {}), 'core/firmware/details/nginx')
    assert.equal(resolvePath(op, answers, { package: 'libc++' }), null)
  })

  test('refuses everything else', () => {
    for (const [method, path] of [
      ['POST', 'core/defaults/factory_defaults'],
      ['GET', 'core/defaults/factory_defaults'],
      ['POST', 'core/hasync_status/restart_all'],
      ['POST', 'core/hasync/get'],
      ['POST', 'core/firmware/status'],
      ['GET', 'syslog/service/stats'],
      ['POST', `auth/user/del/${UUID}`],
      ['GET', `trust/ca/get/${UUID}`],
      ['GET', 'trust/ca/search'],
      ['GET', 'core/hasync/get/'],
      ['GET', '/core/hasync/get'],
      ['GET', 'core/hasync/get?x=1'],
      ['GET', 'core/hasync/get\n'],
      ['GET', 'CORE/hasync/get'],
      ['GET', 'auth/user/get/..'],
      ['GET', `auth/user/get/${UUID}%2f..`],
      ['GET', `auth/user/get/${UUID}/extra`],
      ['GET', 'auth/user/get/'],
      ['GET', 'core/backup/download/other/config-1.xml'],
      ['POST', 'core/firmware/license/../remove'],
      ['POST', 'core/firmware/license/..'],
      ['POST', 'core/firmware/license/libc++'],
    ]) {
      assert.throws(() => assertAllowed(method, path), /not on the allow-list/, `${method} ${path}`)
    }
  })
})

describe('client', () => {
  let server, client
  const requests = []
  before(async () => {
    server = http.createServer((req, res) => {
      requests.push(req.url)
      if (req.url === '/api/core/hasync/get') {
        res.writeHead(302, { location: '/api/core/firmware/reboot' }).end()
      } // any other request hangs
    })
    await listen(server)
    client = createClient({ url: urlOf(server), ...credentials })
  })
  after(() => {
    server.closeAllConnections()
    server.close()
  })

  test('refuses an unlisted request before it opens a connection', async () => {
    await assert.rejects(client.request('POST', 'core/firmware/reboot'), /allow-list/)
    assert.deepEqual(requests, [])
  })

  test('does not follow a redirect', async () => {
    assert.equal((await client.request('GET', 'core/hasync/get')).status, 302)
    assert.deepEqual(requests, ['/api/core/hasync/get'])
  })

  test('reports a timeout as data', async () => {
    const answer = await client.request('GET', 'core/hasync_status/version', { timeout: 50 })
    assert.equal(answer.status, null)
    assert.match(answer.error, /timeout/)
  })
})

describe('redaction', () => {
  const redact = (value, path = 'auth/user/get/{uuid}') => new Redactor().redact(value, path)
  const text = (value) => redact({ note: value }).note

  test('redacts secret fields by name and keeps types and structure', () => {
    const input = {
      user: {
        password: 'hunter2',
        otp_seed: 'JBSWY3DP',
        otp_uri: 'otpauth://totp/a@b?secret=JBSWY3DP',
        authorizedkeys: 'ssh-ed25519 AAAA me@box',
        apikeys: 'abc|$6$$hash|1700000000|note\ndef|$6$$hash2',
        scrambled_password: '0',
        empty_password: '',
        password_number: 1234,
        shell: { '/bin/sh': { value: 'sh', selected: 1 } },
        private_key_location: { firewall: { value: 'Save', selected: 0 } },
        list: [],
        nothing: null,
      },
    }
    const { user } = redact(input)
    assert.equal(user.password, 'REDACTED')
    assert.equal(user.otp_seed, 'REDACTED')
    assert.equal(user.authorizedkeys, 'REDACTED')
    assert.equal(user.apikeys, 'REDACTED|REDACTED|1700000000|note\nREDACTED|REDACTED')
    assert.equal(user.empty_password, '')
    assert.equal(user.password_number, 0)
    for (const key of ['scrambled_password', 'shell', 'private_key_location', 'list', 'nothing']) {
      assert.deepEqual(user[key], input.user[key])
    }
    assert.deepEqual(Object.keys(user), Object.keys(input.user))
    assert.doesNotMatch(JSON.stringify(user), /hunter2|JBSWY3DP|AAAA|hash/)
  })

  test('keeps an option list whose option is named after a secret', () => {
    const input = { priv: { 'page-system-passwordmg': { value: 'Password', selected: 0 } } }
    assert.deepEqual(redact(input), input)
  })

  test('redacts nested values under a secret field', () => {
    assert.deepEqual(redact({ secret: { a: ['x', ''], b: 'y' } }), {
      secret: { a: ['REDACTED', ''], b: 'REDACTED' },
    })
  })

  test('redacts API keys and keeps id the base64 of key', () => {
    const rows = [{ username: 'root', key: KEY, id: btoa(KEY) }]
    const out = redact({ rows }, 'auth/user/search_api_key').rows[0]
    assert.equal(atob(out.id), out.key)
    assert.doesNotMatch(JSON.stringify(out), /stubApiKey/)
    assert.equal(out.username, 'root')
  })

  test('redacts by pattern', () => {
    for (const secret of [
      PRIVATE_PEM,
      '-----BEGIN RSA PRIVATE KEY-----\nMIIEvTopSecretBody (cut off)',
      btoa(PRIVATE_PEM),
      'password hash $6$salt$Abc.def/ghi',
      'WG key qL0yZ3s8Pq1xT5vB7nM9cK2jH4gF6dS8aQ0wE1rT2yU=',
      'deadbeef'.repeat(4),
      'ssh-rsa AAAAB3Nza me@box',
    ]) {
      const out = text(`before ${secret}`)
      assert.match(out, /^before /)
      assert.match(out, /REDACTED/)
      assert.doesNotMatch(out, /TopSecret|salt|qL0y|deadbeef|AAAAB3|LS0t/)
    }
  })

  test('redacts host names, addresses, e-mail and MACs', () => {
    assert.equal(text('from 8.8.4.4.'), 'from 203.0.113.1.')
    assert.equal(text('at 192.168.1.1 and 127.0.0.1'), 'at 192.168.1.1 and 127.0.0.1')
    assert.equal(text('2a00:1450::5 ::1'), '2001:db8::1 ::1')
    assert.equal(text('12:34:56'), '12:34:56')
    assert.equal(text('a.b@corp.example.net'), 'user1@example.invalid')
    assert.equal(text('08:00:27:aa:bb:cc'), '00:00:5e:00:53:01')
    assert.equal(text('fw.mylab.lan up'), 'host-1.example.invalid up')
    assert.equal(redact({ '8.8.4.4': 'x' })['203.0.113.1'], 'x')
    assert.equal(redact({ version: '9.18.30.1' }).version, '9.18.30.1')
    assert.equal(redact({ uuid: 'd'.repeat(32) }).uuid, 'd'.repeat(32))
    assert.equal(redact({ uuid: UUID }).uuid, UUID)
  })

  test('uses one placeholder per value', () => {
    const out = redact({ a: '8.8.4.4', b: '1.1.1.1', c: '8.8.4.4' })
    assert.equal(out.a, out.c)
    assert.notEqual(out.a, out.b)
  })

  test('redacts a learned host and secret everywhere', () => {
    const r = new Redactor({ hosts: ['gw.corp.test'] })
    const hasync = {
      hasync: { synchronizetoip: '10.9.8.7', username: 'syncer', password: 'sync-pass-1' },
    }
    const own = JSON.stringify(r.redact(hasync, 'core/hasync/get'))
    const message = 'OPNsense: 10.9.8.7 at gw.corp.test with sync-pass-1, https://peer:444/x'
    const other = r.redact({ message }, 'core/hasync_status/version').message
    assert.doesNotMatch(own, /syncer|10\.9|sync-pass/)
    assert.doesNotMatch(other, /10\.9\.8\.7|corp|sync-pass|peer/)
    assert.match(other, /^OPNsense/)
  })

  test('redacts certificate subjects, serials and dumps', () => {
    const info = redact(
      {
        name: '/C=NL/CN=vpn.corp.test',
        serialNumber: '12345678901234567890',
        commonname: 'vpn',
        issuer: { organization: 'Corp' },
        valid_to: 1,
      },
      'trust/ca/ca_info/{caref}'
    )
    assert.doesNotMatch(JSON.stringify(info), /vpn|Corp|corp|123456/)
    assert.equal(info.valid_to, 1)

    const dump = [
      'Certificate:',
      '        Version: 3 (0x2)',
      '        Serial Number:',
      '            12:34:56',
      '        Subject: C=NL, CN=vpn corp',
      '            Not After : Jan  1 00:00:00 2030 GMT',
      '                DNS:vpn',
      '-----BEGIN CERTIFICATE-----',
      'MIIabc',
      '-----END CERTIFICATE-----',
      '',
    ].join('\n')
    const { stdout } = redact(
      { exit_status: 0, stderr: '', stdout: dump },
      'trust/ca/raw_dump/{uuid}'
    )
    assert.doesNotMatch(stdout, /12:34:56|vpn|MIIabc/)
    assert.match(stdout, /Version: 3 \(0x2\)/)
    assert.match(stdout, /Not After : Jan {2}1/)

    const ocsp = redact(
      { payload: 'V\t300101000000Z\t\t0ABC\tunknown\t/CN=vpn\n' },
      'trust/crl/get_ocsp_info_data/{caref}'
    )
    assert.equal(ocsp.payload, 'V\t300101000000Z\t\t00\tunknown\t/CN=REDACTED\n')
  })

  test('redacts remote hosts in the syslog statistics', () => {
    const row = (SourceName, SourceInstance) => ({ SourceName, SourceInstance })
    const out = redact(
      {
        rows: [
          row('dst.network', 'tcp,loghost:514'),
          row('dst.file', '/var/log/a.log'),
          row('src.host', 'mybox'),
        ],
      },
      'syslog/service/stats'
    )
    assert.deepEqual(
      out.rows.map((r) => r.SourceInstance),
      ['tcp,host-1.example.invalid:514', '/var/log/a.log', 'host-2.example.invalid']
    )
  })

  test('redacts diff lines down to their markup', () => {
    const esc = (s) =>
      s
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;')
    const cases = [
      ['--- /conf/backup/config-1700000000.xml\t2026-12-01 10:00:00.000000000 +0100'],
      ['@@ -1,3 +1,3 @@'],
      ['   <revision>'],
      ['-    <time>1700000000.12</time>'],
      ['+    <prv>c2VjcmV0</prv>', '+    <prv>REDACTED</prv>'],
      ['+    <hostname>gw</hostname>', '+    <hostname>REDACTED</hostname>'],
      [' <enabled>1</enabled>'],
      ['+<pin>1234</pin>', '+<pin>REDACTED</pin>'],
      ['+<password>1</password>', '+<password>REDACTED</password>'],
      ['+c2VjcmV0IGJhc2U2NA==', '+REDACTED'],
      [`+  <user uuid="${UUID}" note="it's secret">`, `+  <user uuid="${UUID}" note="REDACTED">`],
      ['+  <descr><![CDATA[secret]]></descr>', '+  <descr>REDACTED</descr>'],
      ['+  half <b>secret</b>', '+  REDACTED'],
      ['-- secret', '-REDACTED'],
      ['\\ No newline at end of file'],
      [''],
    ]
    const out = redact(
      { items: cases.map(([line]) => esc(line)) },
      'core/backup/diff/this/{backup1}/{backup2}'
    )
    assert.deepEqual(
      out.items,
      cases.map(([line, expected = line]) => esc(expected))
    )
  })

  test('finds a leak in text', () => {
    const r = new Redactor({ secrets: [SECRET] })
    r.redact({ password: 'learned-pass' }, 'a/b/c')
    assert.ok(r.leaks(`x ${SECRET}`))
    assert.ok(r.leaks('x learned-pass'))
    assert.ok(r.leaks(JSON.stringify(PRIVATE_PEM)))
    r.redact({ password: 'two\nlines' }, 'a/b/c')
    assert.ok(r.leaks(JSON.stringify('x two\nlines')))
    assert.ok(!r.leaks('clean'))
  })
})

describe('script', () => {
  // --no-dotenv: a spec must never pick up a real .env and reach the firewall.
  const run = (args, env) =>
    new Promise((resolve) => {
      const child = spawn(process.execPath, [script, '--no-dotenv', ...args], {
        env: { PATH: process.env.PATH, ...env },
      })
      let output = ''
      child.stdout.on('data', (data) => (output += data))
      child.stderr.on('data', (data) => (output += data))
      child.on('close', (code) => resolve({ code, output }))
    })

  let server, out, env
  let requests = []
  let authorized = true
  let status = 200
  const bodies = {
    'core/tunables/search_item': { rows: [{ uuid: 'a'.repeat(32) }, { uuid: UUID }] },
    'core/hasync/get': { hasync: { password: 'sync-pass-1', synchronizetoip: 'peer.corp.test' } },
    'auth/user/search': { rows: [{ uuid: UUID, password: 'sync-pass-1' }] },
    'trust/ca/ca_list': { rows: [{ caref: CAREF, descr: 'CA' }], count: 1 },
    'trust/crl/search': { rows: [{ refid: CAREF, descr: 'CA' }] },
    'auth/priv/search': { rows: [{ id: 'page-all', users: ['root'] }] },
    'core/backup/backups/this': { items: [{ id: 'config-2.xml' }, { id: 'config-1.xml' }] },
  }
  const downloadHeaders = {
    'content-type': 'application/octet-stream',
    'content-disposition': 'attachment; filename=config-gw.corp.test-2.xml',
  }

  before(async () => {
    const expected = `Basic ${Buffer.from(`${KEY}:${SECRET}`).toString('base64')}`
    server = http.createServer((req, res) => {
      const path = req.url.replace('/api/', '')
      requests.push(`${req.method} ${path}`)
      authorized &&= req.headers.authorization === expected
      if (path === 'core/hasync_status/version') return req.socket.destroy()
      if (path === 'core/hasync_status/services') {
        return res.writeHead(500).end('peer.corp.test down')
      }
      if (path.startsWith('core/backup/download')) {
        return res.writeHead(200, downloadHeaders).end(`<xml>${PRIVATE_PEM}</xml>`)
      }
      const echo = { message: `echo ${KEY} ${SECRET} sync-pass-1 peer.corp.test` }
      res.writeHead(status, { 'content-type': 'application/json' })
      res.end(JSON.stringify(bodies[path] ?? echo))
    })
    await listen(server)
    out = mkdtempSync(join(tmpdir(), '10sense-fixtures-'))
    env = { OPNSENSE_URL: urlOf(server), OPNSENSE_API_KEY: KEY, OPNSENSE_API_SECRET: SECRET }
  })
  after(() => {
    server.closeAllConnections()
    server.close()
    rmSync(out, { recursive: true, force: true })
  })

  test('--dry-run lists every operation and sends nothing, even without credentials', async () => {
    for (const environment of [{}, env]) {
      const { code, output } = await run(['--dry-run', '--out', out], environment)
      assert.equal(code, 0)
      for (const op of OPERATIONS) {
        assert.ok(output.includes(`${op.method} /api/${op.path}`), op.path)
      }
    }
    assert.deepEqual(requests, [])
    assert.deepEqual(readdirSync(out), [])
  })

  test('stops without credentials', async () => {
    const { code, output } = await run(['--out', out], { OPNSENSE_URL: env.OPNSENSE_URL })
    assert.equal(code, 1)
    assert.match(output, /OPNSENSE_API_KEY/)
    assert.deepEqual(requests, [])
  })

  test('refuses an unknown option or a malformed uuid', async () => {
    assert.equal((await run(['--dryrun'], env)).code, 1)
    assert.equal((await run(['--ca-uuid', '../x'], env)).code, 1)
    assert.deepEqual(requests, [])
  })

  test('captures, redacts, records failures and leaks nothing', async () => {
    const { code, output } = await run(['--out', out, '--cert-uuid', UUID], env)
    assert.equal(code, 0, output)
    assert.match(output, /review .* before/i)
    assert.ok(authorized)

    const index = JSON.parse(readFileSync(join(out, 'index.json'), 'utf8'))
    assert.equal(index.length, OPERATIONS.length)
    const entry = (path) => index.find((e) => e.operation.endsWith(` /api/${path}`))
    assert.equal(entry('core/hasync/get').status, 200)
    assert.equal(entry('core/hasync_status/version').status, null)
    assert.ok(entry('core/hasync_status/version').note)
    assert.equal(entry('core/hasync_status/services').status, 500)
    assert.equal(entry('core/hasync_status/services').file, null)
    assert.match(entry('trust/ca/raw_dump/{uuid}').note, /skipped/)
    assert.equal(entry('trust/cert/raw_dump/{uuid}').status, 200)
    for (const e of index) if (e.file) assert.ok(existsSync(join(out, e.file)), e.file)

    assert.ok(requests.includes(`GET core/tunables/get_item/${UUID}`))
    assert.ok(requests.includes('GET core/backup/diff/this/config-2.xml/config-1.xml'))
    assert.ok(requests.includes(`GET trust/crl/get/${CAREF}`))
    for (const request of requests) assertAllowed(...request.split(' '))

    const files = readdirSync(out).map((file) => readFileSync(join(out, file), 'utf8'))
    const all = output + files.join('')
    const pair = Buffer.from(`${KEY}:${SECRET}`).toString('base64')
    for (const secret of [KEY, SECRET, pair, 'sync-pass-1', 'corp.test', 'PRIVATE KEY']) {
      assert.ok(!all.includes(secret), secret)
    }
    const { file } = entry('core/backup/download/this/{backup}')
    const download = JSON.parse(readFileSync(join(out, file), 'utf8'))
    assert.deepEqual(Object.keys(download), ['status', 'headers'])
  })

  test('drops the old fixture of an operation that now fails, and stops at a 401', async () => {
    requests = []
    status = 401
    const { code, output } = await run(['--out', out], env)
    assert.equal(code, 1)
    assert.match(output, /401/)
    assert.equal(requests.length, 1)
    // A refused run proves nothing about the fixtures, so it leaves them alone.
    assert.ok(readdirSync(out).length > 2)

    status = 500
    assert.equal((await run(['--out', out], env)).code, 0)
    assert.ok(!existsSync(join(out, 'core-hasync-get.json')))
  })
})
