import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../app'
import { createTestDb } from './testDb'
import { startFakeFirewall } from './fakeFirewall'

const HOST = '127.0.0.1:3001'
let test: ReturnType<typeof createTestDb>
let app: FastifyInstance
let a: Awaited<ReturnType<typeof startFakeFirewall>>
let b: Awaited<ReturnType<typeof startFakeFirewall>>
const ids = { a: '', b: '', off: '', dead: '' }

beforeAll(async () => {
  test = createTestDb()
  app = buildApp({ db: test.db })
  a = await startFakeFirewall({ key: 'keyA', secret: 'secretA' })
  b = await startFakeFirewall({ key: 'keyB', secret: 'secretB' })
  const dead = await startFakeFirewall()
  await dead.close()

  const add = async (name: string, url: string, key: string, secret: string, enabled = true) =>
    (
      await test.db.instance.create({
        data: { name, url, apiKey: key, apiSecret: secret, enabled },
      })
    ).id
  ids.a = await add('a', a.url, 'keyA', 'secretA')
  ids.b = await add('b', b.url, 'keyB', 'secretB')
  ids.off = await add('off', 'https://off.invalid', 'k', 's', false)
  ids.dead = await add('dead', dead.url, 'k', 's')
})
afterAll(async () => {
  await app.close()
  await test.close()
  await a.close()
  await b.close()
})

const basic = (key: string, secret: string) =>
  `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}`

const get = (id: string | undefined, headers: Record<string, string> = {}, url = '/api/x/y') =>
  app.inject({ url, headers: { host: HOST, ...(id ? { 'x-instance-id': id } : {}), ...headers } })

describe('proxy', () => {
  it('routes by header', async () => {
    a.requests.length = 0
    b.requests.length = 0
    const res = await get(ids.a)
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ path: '/api/x/y' })
    expect(a.requests).toHaveLength(1)
    expect(b.requests).toHaveLength(0)
    expect(a.requests[0]?.headers.authorization).toBe(basic('keyA', 'secretA'))

    await get(ids.b)
    expect(b.requests[0]?.headers.authorization).toBe(basic('keyB', 'secretB'))
  })

  it.each(['application/json', 'application/x-www-form-urlencoded', 'text/plain'])(
    'passes query and %s body',
    async (type) => {
      a.requests.length = 0
      const body = '{"a":1,  "b":"ü&="}'
      const res = await app.inject({
        method: 'POST',
        url: '/api/x/y?z=1',
        headers: { host: HOST, 'x-instance-id': ids.a, 'content-type': type },
        payload: body,
      })
      expect(res.statusCode).toBe(200)
      expect(a.requests[0]).toMatchObject({ method: 'POST', url: '/api/x/y?z=1', body })
    }
  )

  it('strips credentials', async () => {
    a.requests.length = 0
    const res = await get(ids.a, {
      cookie: 'PHPSESSID=browser',
      authorization: 'Basic bm9wZQ==',
      referer: 'https://localhost:5173/',
      origin: 'https://localhost:5173',
    })
    const sent = a.requests[0]?.headers
    expect(sent?.cookie).toBeUndefined()
    expect(sent?.referer).toBeUndefined()
    expect(sent?.origin).toBeUndefined()
    expect(sent?.['x-instance-id']).toBeUndefined()
    expect(sent?.authorization).toBe(basic('keyA', 'secretA'))
    expect(res.headers['set-cookie']).toBeUndefined()
  })

  it('passes firewall errors on', async () => {
    const stale = await startFakeFirewall({ apiStatus: 401 })
    const { id } = await test.db.instance.create({
      data: { name: 'stale', url: stale.url, apiKey: 'k', apiSecret: 's' },
    })
    expect((await get(id)).statusCode).toBe(401)
    await stale.close()
  })

  it.each([
    ['no header', () => undefined, 400, 'instance_required'],
    ['an unknown instance', () => 'nope', 404, 'instance_not_found'],
    ['a disabled instance', () => ids.off, 409, 'instance_disabled'],
    ['an unreachable firewall', () => ids.dead, 502, 'firewall_unreachable'],
  ])('answers %s', async (_, id, status, code) => {
    const res = await get(id())
    expect(res.statusCode).toBe(status)
    expect(res.json().code).toBe(code)
    expect(res.json().errorMessage).toBeTruthy()
  })

  it('refuses cross-site requests', async () => {
    const res = await get(ids.a, { 'sec-fetch-site': 'cross-site' })
    expect(res.statusCode).toBe(403)
  })
})
