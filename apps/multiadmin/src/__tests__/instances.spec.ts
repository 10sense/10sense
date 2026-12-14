import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { InstanceCreateSchema } from '@shared/zod/multiadmin/instance.dto'
import { buildApp } from '../app'
import { createTestDb } from './testDb'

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
beforeEach(async () => {
  await test.db.instance.deleteMany()
})

const seed = () =>
  test.db.instance.create({
    data: { name: 'fw01', url: 'https://10.0.0.1', apiKey: 'k', apiSecret: 's' },
  })

const list = (headers: Record<string, string> = {}) =>
  app.inject({ url: '/multiadmin-api/instances', headers: { host: HOST, ...headers } })

describe('instances', () => {
  it('lists instances without credentials', async () => {
    const { id } = await seed()
    const res = await list()
    expect(res.json()).toEqual([{ id, name: 'fw01', url: 'https://10.0.0.1', enabled: true }])
  })

  it('deletes an instance', async () => {
    const { id } = await seed()
    const res = await app.inject({
      method: 'DELETE',
      url: `/multiadmin-api/instances/${id}`,
      headers: { host: HOST },
    })
    expect(res.statusCode).toBe(204)
    expect(await test.db.instance.count()).toBe(0)
  })

  it('404s on deleting an unknown id', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: '/multiadmin-api/instances/nope',
      headers: { host: HOST },
    })
    expect(res.statusCode).toBe(404)
    expect(res.json().code).toBe('instance_not_found')
  })

  it('refuses an unknown Host', async () => {
    const res = await list({ host: 'evil.test' })
    expect(res.statusCode).toBe(403)
  })

  it('refuses a cross-site request', async () => {
    const res = await list({ 'sec-fetch-site': 'cross-site' })
    expect(res.statusCode).toBe(403)
  })

  it('refuses a request from another port on the same host', async () => {
    const res = await list({ 'sec-fetch-site': 'same-site' })
    expect(res.statusCode).toBe(403)
  })
})

describe('instance urls', () => {
  const parse = (url: string) =>
    InstanceCreateSchema.safeParse({
      name: 'a',
      url,
      credentials: { kind: 'key', key: 'k', secret: 's' },
    })

  it('normalizes urls', () => {
    expect(parse(' HTTPS://FW01/ ').data?.url).toBe('https://fw01')
  })

  it.each(['fw01', 'ftp://fw01', 'https://fw01/ui', 'https://u:p@fw01'])('rejects %s', (url) => {
    expect(parse(url).error?.issues[0]?.message).toBe('url_invalid')
  })
})
