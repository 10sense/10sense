import type { Writable } from 'node:stream'
import Fastify, { type FastifyInstance } from 'fastify'
import { ZodError } from 'zod'
import type { PrismaClient } from './db'
import { AppError } from './errors'
import { instanceRoutes } from './routes/instances'
import { proxyRoutes } from './routes/proxy'

export interface AppOptions {
  db: PrismaClient
  /** The port the app is reached on; part of the accepted Host headers. */
  port?: number
  /** Where to write logs. Nothing is logged without it. */
  logStream?: Writable
}

export function buildApp({ db, port = 3001, logStream }: AppOptions): FastifyInstance {
  const app = Fastify({ logger: logStream ? { stream: logStream } : false })
  const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`])

  // There is no login, so keep other web pages out: a rebound DNS name fails
  // the Host check, and a browser marks requests from other origins.
  app.addHook('onRequest', async (request) => {
    const site = request.headers['sec-fetch-site']
    const ownOrigin = site === undefined || site === 'same-origin' || site === 'none'
    if (!hosts.has(request.headers.host ?? '') || !ownOrigin) {
      throw new AppError(403, 'forbidden')
    }
  })

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.status).send(error.toBody())
    }
    if (error instanceof ZodError) {
      const issue = error.issues[0]
      const code = issue?.message === 'url_invalid' ? 'url_invalid' : 'required'
      const field = issue?.path.at(-1)
      const invalid = new AppError(400, code, field === undefined ? {} : { field: String(field) })
      return reply.status(400).send(invalid.toBody())
    }
    const { code, name, statusCode } = error as { code?: string; name: string; statusCode?: number }
    // Only the code: Prisma messages can quote field values, such as secrets.
    request.log.error({ cause: code ?? name }, 'request failed')
    const status = statusCode && statusCode < 500 ? statusCode : 500
    return reply.status(status).send(new AppError(status, 'internal').toBody())
  })

  app.register(instanceRoutes, { prefix: '/multiadmin-api', db })
  app.register(proxyRoutes, { db })
  return app
}
