import type { FastifyBaseLogger, FastifyPluginAsync } from 'fastify'
import {
  ConnectionTestSchema,
  InstanceCreateSchema,
  InstanceUpdateSchema,
  type Credentials,
  type Instance,
  type InstanceStatus,
} from '@shared/zod/multiadmin/instance.dto'
import type { PrismaClient } from '../db'
import { AppError } from '../errors'
import { checkAccess, checkLogin, issueKey, probe } from '../instance'

/** What the API shows of an instance: never its key or secret. */
const publicFields = { id: true, name: true, url: true, enabled: true } as const

type ById = { Params: { id: string } }

export const instanceRoutes: FastifyPluginAsync<{ db: PrismaClient }> = async (app, { db }) => {
  async function find(id: string) {
    const instance = await db.instance.findUnique({ where: { id } })
    if (!instance) throw new AppError(404, 'instance_not_found')
    return instance
  }

  /** Fail before contacting a firewall if the name or address is in use. */
  async function checkFree(name?: string, url?: string, ownId?: string) {
    const others = ownId ? { id: { not: ownId } } : {}
    if (name && (await db.instance.findFirst({ where: { name, ...others } }))) {
      throw new AppError(409, 'name_taken', { field: 'name' })
    }
    if (url && (await db.instance.findFirst({ where: { url, ...others } }))) {
      throw new AppError(409, 'url_taken', { field: 'url' })
    }
  }

  // Changes nothing: a login is only tried, and no key is created until a save.
  app.post('/test', async (request, reply) => {
    const { id, url, credentials } = ConnectionTestSchema.parse(request.body)
    if (credentials?.kind === 'login') {
      await checkLogin(url, credentials.username, credentials.password)
    } else if (credentials) {
      await checkKey(url, { apiKey: credentials.key, apiSecret: credentials.secret })
    } else if (id) {
      await checkKey(url, await find(id))
    } else {
      throw new AppError(400, 'required', { field: 'key' })
    }
    return reply.status(204).send()
  })

  app.get('/instances', async (): Promise<Instance[]> => {
    return db.instance.findMany({ select: publicFields, orderBy: { name: 'asc' } })
  })

  app.post('/instances', async (request, reply) => {
    const { name, url, enabled, credentials } = InstanceCreateSchema.parse(request.body)
    await checkFree(name, url)
    const key = await workingKey(url, credentials)
    const instance = await store(credentials, request.log, () =>
      db.instance.create({ data: { name, url, enabled, ...key }, select: publicFields })
    )
    return reply.status(201).send(instance)
  })

  app.patch<ById>('/instances/:id', async (request): Promise<Instance> => {
    const current = await find(request.params.id)
    const { name, url, enabled, credentials } = InstanceUpdateSchema.parse(request.body)
    await checkFree(name, url, current.id)

    // Only a new address or key is tested, so an offline firewall can still be
    // renamed or disabled.
    const moved = url !== undefined && url !== current.url
    let key: Key | undefined
    if (credentials) {
      key = await workingKey(url ?? current.url, credentials)
    } else if (moved) {
      await checkKey(url, current)
    }

    return store(credentials, request.log, () =>
      db.instance.update({
        where: { id: current.id },
        data: { name, url, enabled, ...key },
        select: publicFields,
      })
    )
  })

  app.delete<ById>('/instances/:id', async (request, reply) => {
    const { count } = await db.instance.deleteMany({ where: { id: request.params.id } })
    if (!count) throw new AppError(404, 'instance_not_found')
    return reply.status(204).send()
  })

  app.get<ById>('/instances/:id/status', async (request): Promise<InstanceStatus> => {
    const { url, apiKey, apiSecret } = await find(request.params.id)
    return { status: await probe(url, apiKey, apiSecret) }
  })
}

/**
 * Run the database write. If it fails after a key was issued for these
 * credentials, say that the key is still on the firewall.
 */
async function store<T>(
  credentials: Credentials | undefined,
  log: FastifyBaseLogger,
  write: () => Promise<T>
): Promise<T> {
  try {
    return await write()
  } catch (error) {
    if (credentials?.kind !== 'login') throw error
    const { code, name } = error as { code?: string; name: string }
    // Only the code, as in app.ts: the message can quote the key.
    log.error({ cause: code ?? name }, 'save failed after a key was issued')
    throw new AppError(422, 'key_orphaned')
  }
}

interface Key {
  apiKey: string
  apiSecret: string
}

/** Throw unless the firewall at `url` answers and accepts the key. */
async function checkKey(url: string, { apiKey, apiSecret }: Key): Promise<void> {
  const { status, redirectsTo } = await checkAccess(url, apiKey, apiSecret)
  if (redirectsTo) throw new AppError(422, 'url_redirects', { detail: redirectsTo })
  if (status === 'key_rejected') throw new AppError(422, 'key_rejected')
  if (status === 'offline') throw new AppError(502, 'firewall_unreachable')
}

/** The key to store for these credentials, issued if need be, and tested. */
async function workingKey(url: string, credentials: Credentials): Promise<Key> {
  if (credentials.kind === 'key') {
    const key = { apiKey: credentials.key, apiSecret: credentials.secret }
    await checkKey(url, key)
    return key
  }
  const issued = await issueKey(url, credentials.username, credentials.password)
  const key = { apiKey: issued.key, apiSecret: issued.secret }
  try {
    await checkKey(url, key)
  } catch {
    // The user has to know there is now a key they may want to delete.
    throw new AppError(422, 'key_orphaned')
  }
  return key
}
