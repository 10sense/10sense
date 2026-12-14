import { Writable } from 'node:stream'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../app'
import { createTestDb } from './testDb'
import { startFakeFirewall, type FakeFirewallOptions } from './fakeFirewall'

const HOST = '127.0.0.1:3001'
let test: ReturnType<typeof createTestDb>
let app: FastifyInstance
let log = ''

beforeAll(() => {
  test = createTestDb()
  const logStream = new Writable({
    write(chunk, _, done) {
      log += String(chunk)
      done()
    },
  })
  app = buildApp({ db: test.db, logStream })
})
afterAll(async () => {
  await app.close()
  await test.close()
})
beforeEach(async () => {
  log = ''
  await test.db.instance.deleteMany()
})

const open: Awaited<ReturnType<typeof startFakeFirewall>>[] = []
async function fake(options?: FakeFirewallOptions) {
  const firewall = await startFakeFirewall(options)
  open.push(firewall)
  return firewall
}
afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all(open.splice(0).map((f) => f.close()))
})

async function deadUrl() {
  const firewall = await startFakeFirewall()
  await firewall.close()
  return firewall.url
}

const login = { kind: 'login', username: 'root', password: 'opnsense' }
const pasted = { kind: 'key', key: 'K+/=', secret: 'S+/=' }

const send = (method: 'GET' | 'POST' | 'PATCH', path: string, payload?: object) =>
  app.inject({ method, url: `/multiadmin-api${path}`, headers: { host: HOST }, payload })

const create = (url: string, credentials: object = pasted, name = 'fw01') =>
  send('POST', '/instances', { name, url, credentials })

/** A stored instance whose firewall doesn't answer. */
const seedOffline = async () =>
  test.db.instance.create({
    data: { name: 'old', url: await deadUrl(), apiKey: 'k0', apiSecret: 's0' },
  })

describe('adopting', () => {
  it.each([
    ['by login', login],
    ['with a pasted key', pasted],
  ])('adopts %s', async (_, credentials) => {
    const { url } = await fake()
    const res = await create(url, credentials)
    expect(res.statusCode).toBe(201)
    const row = await test.db.instance.findFirstOrThrow()
    expect(row).toMatchObject({ name: 'fw01', url, apiKey: 'K+/=', apiSecret: 'S+/=' })
    expect(res.json()).toEqual({ id: row.id, name: 'fw01', url, enabled: true })
  })

  it('checks the name before contacting the firewall', async () => {
    await seedOffline()
    const firewall = await fake()
    const res = await create(firewall.url, login, 'old')
    expect(res.statusCode).toBe(409)
    expect(res.json()).toMatchObject({ code: 'name_taken', field: 'name' })
    expect(firewall.requests).toHaveLength(0)
  })

  it('treats another spelling of an address as the same firewall', async () => {
    const firewall = await fake()
    await create(firewall.url)
    const res = await create(`${firewall.url.toUpperCase()}/`, pasted, 'fw02')
    expect(res.json()).toMatchObject({ code: 'url_taken', field: 'url' })
  })

  it('saves nothing when the key is rejected', async () => {
    const { url } = await fake()
    const res = await create(url, { kind: 'key', key: 'wrong', secret: 'wrong' })
    expect(res.statusCode).toBe(422)
    expect(res.json().code).toBe('key_rejected')
    expect(await test.db.instance.count()).toBe(0)
  })

  it('says which address to use when a pasted key meets a redirect', async () => {
    const { url } = await fake({ apiRedirect: 'https://fw01' })
    const res = await create(url)
    expect(res.statusCode).toBe(422)
    expect(res.json()).toMatchObject({ code: 'url_redirects', detail: 'https://fw01' })
    expect(await test.db.instance.count()).toBe(0)
  })

  it('saves nothing when the firewall is unreachable', async () => {
    const res = await create(await deadUrl())
    expect(res.statusCode).toBe(502)
    expect(res.json().code).toBe('firewall_unreachable')
    expect(await test.db.instance.count()).toBe(0)
  })

  it('reports a key left on the firewall', async () => {
    const { url } = await fake({ apiStatus: 401 })
    const res = await create(url, login)
    expect(res.statusCode).toBe(422)
    expect(res.json().code).toBe('key_orphaned')
    expect(await test.db.instance.count()).toBe(0)
  })

  it('reports a key left on the firewall when the save fails', async () => {
    const { url } = await fake()
    vi.spyOn(test.db.instance, 'create').mockRejectedValue(new Error('bad value K+/= S+/='))
    const res = await create(url, login)
    expect(res.statusCode).toBe(422)
    expect(res.json().code).toBe('key_orphaned')
    expect(res.body).not.toContain('S+/=')
    expect(log).toContain('save failed')
    expect(log).not.toContain('S+/=')
  })

  it('names the field that is missing', async () => {
    const res = await create('https://fw01', { kind: 'login', username: 'root', password: '' })
    expect(res.statusCode).toBe(400)
    expect(res.json()).toMatchObject({ code: 'required', field: 'password' })
  })
})

describe('editing', () => {
  const adopt = async () => {
    const firewall = await fake()
    const { id } = (await create(firewall.url)).json<{ id: string }>()
    return { id, firewall }
  }
  const row = (id: string) => test.db.instance.findUniqueOrThrow({ where: { id } })

  it('renames an offline instance', async () => {
    const { id } = await seedOffline()
    const res = await send('PATCH', `/instances/${id}`, { name: 'new' })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ name: 'new' })
  })

  it('does not test the connection when the url is sent unchanged', async () => {
    const { id, url } = await seedOffline()
    const res = await send('PATCH', `/instances/${id}`, { url, enabled: false })
    expect(res.statusCode).toBe(200)
  })

  it('tests the key when the url changes', async () => {
    const { id, firewall } = await adopt()
    const res = await send('PATCH', `/instances/${id}`, { url: await deadUrl() })
    expect(res.statusCode).toBe(502)
    expect((await row(id)).url).toBe(firewall.url)
  })

  it('says which address to use when the new url redirects', async () => {
    const { id } = await adopt()
    const moved = await fake({ apiRedirect: 'https://fw01' })
    const res = await send('PATCH', `/instances/${id}`, { url: moved.url })
    expect(res.json()).toMatchObject({ code: 'url_redirects', detail: 'https://fw01' })
  })

  it('keeps the key when credentials are omitted', async () => {
    const { id } = await adopt()
    const other = await fake()
    const res = await send('PATCH', `/instances/${id}`, { url: other.url })
    expect(res.statusCode).toBe(200)
    expect(await row(id)).toMatchObject({ url: other.url, apiSecret: 'S+/=' })
  })

  it('replaces the key when credentials are sent', async () => {
    const { id } = await seedOffline()
    const { url } = await fake()
    const res = await send('PATCH', `/instances/${id}`, { url, credentials: login })
    expect(res.statusCode).toBe(200)
    expect(await row(id)).toMatchObject({ apiKey: 'K+/=', apiSecret: 'S+/=' })
  })

  it('reports a key left on the firewall when the update fails', async () => {
    const { id } = await adopt()
    vi.spyOn(test.db.instance, 'update').mockRejectedValue(new Error('gone'))
    const res = await send('PATCH', `/instances/${id}`, { credentials: login })
    expect(res.json().code).toBe('key_orphaned')
  })

  it('refuses a name another instance has', async () => {
    await seedOffline()
    const { id } = await adopt()
    const res = await send('PATCH', `/instances/${id}`, { name: 'old' })
    expect(res.json()).toMatchObject({ code: 'name_taken', field: 'name' })
  })

  it('404s on an unknown id', async () => {
    const res = await send('PATCH', '/instances/nope', { name: 'x' })
    expect(res.statusCode).toBe(404)
  })
})

describe('status', () => {
  it('reports online, offline and a rejected key', async () => {
    const good = await fake()
    const stale = await fake({ key: 'changed' })
    const data = { apiKey: 'K+/=', apiSecret: 'S+/=' }
    const rows = await Promise.all(
      [good.url, await deadUrl(), stale.url].map((url, i) =>
        test.db.instance.create({ data: { ...data, name: `fw${i}`, url } })
      )
    )
    const statuses = await Promise.all(
      rows.map(async (r) => (await send('GET', `/instances/${r.id}/status`)).json())
    )
    expect(statuses).toEqual([
      { status: 'online' },
      { status: 'offline' },
      { status: 'key_rejected' },
    ])
  })
})

describe('logging', () => {
  const secrets = ['opnsense-pw', 'K+/=', 'S+/=']

  it('logs no credentials', async () => {
    const { url } = await fake({ password: 'opnsense-pw' })
    const res = await create(url, { ...login, password: 'opnsense-pw' })
    expect(res.statusCode).toBe(201)
    expect(log).toContain('/multiadmin-api/instances')
    for (const secret of secrets) expect(log).not.toContain(secret)
  })

  it('logs no credentials when the save throws', async () => {
    const { url } = await fake()
    vi.spyOn(test.db.instance, 'create').mockRejectedValue(new Error('bad value K+/= S+/='))
    const res = await create(url)
    expect(res.statusCode).toBe(500)
    expect(log).toContain('request failed')
    for (const secret of secrets) {
      expect(log).not.toContain(secret)
      expect(res.body).not.toContain(secret)
    }
  })
})
