import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../app'
import { createTestDb } from './testDb'
import { startFakeFirewall, type FakeFirewallOptions } from './fakeFirewall'

const HOST = '127.0.0.1:3001'
let test: ReturnType<typeof createTestDb>
let app: FastifyInstance

beforeAll(() => {
  test = createTestDb()
  app = buildApp({ db: test.db })
})
afterAll(async () => {
  await app.close()
  await test.close()
})
beforeEach(() => test.db.instance.deleteMany())

const open: Awaited<ReturnType<typeof startFakeFirewall>>[] = []
async function fake(options?: FakeFirewallOptions) {
  const firewall = await startFakeFirewall(options)
  open.push(firewall)
  return firewall
}
afterEach(async () => {
  await Promise.all(open.splice(0).map((f) => f.close()))
})

const post = (path: string, payload: object) =>
  app.inject({ method: 'POST', url: `/multiadmin-api${path}`, headers: { host: HOST }, payload })

const login = { kind: 'login', username: 'root', password: 'opnsense' }
const pasted = { kind: 'key', key: 'K+/=', secret: 'S+/=' }

describe('testing a connection', () => {
  it('checks a login without creating a key, and signs out', async () => {
    const firewall = await fake()
    const res = await post('/test', { url: firewall.url, credentials: login })
    expect(res.statusCode).toBe(204)
    expect(firewall.requests.some((r) => r.url.includes('add_api_key'))).toBe(false)
    expect(firewall.requests.at(-1)?.url).toBe('/index.php?logout')
    expect(await test.db.instance.count()).toBe(0)
  })

  it('reports a wrong password', async () => {
    const { url } = await fake({ password: 'other' })
    const res = await post('/test', { url, credentials: login })
    expect(res.statusCode).toBe(422)
    expect(res.json().code).toBe('invalid_credentials')
  })

  it('accepts a pasted key and saves nothing', async () => {
    const { url } = await fake()
    expect((await post('/test', { url, credentials: pasted })).statusCode).toBe(204)
    expect(await test.db.instance.count()).toBe(0)
  })

  it('reports a rejected key', async () => {
    const { url } = await fake()
    const res = await post('/test', {
      url,
      credentials: { kind: 'key', key: 'bad', secret: 'bad' },
    })
    expect(res.json().code).toBe('key_rejected')
  })

  it("uses an instance's stored key when none is given", async () => {
    const { url } = await fake()
    const { id } = (await post('/instances', { name: 'a', url, credentials: pasted })).json<{
      id: string
    }>()
    expect((await post('/test', { id, url })).statusCode).toBe(204)
  })

  it('needs credentials or an instance', async () => {
    const { url } = await fake()
    const res = await post('/test', { url })
    expect(res.statusCode).toBe(400)
    expect(res.json()).toMatchObject({ code: 'required', field: 'key' })
  })
})
