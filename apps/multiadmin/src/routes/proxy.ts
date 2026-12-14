import replyFrom from '@fastify/reply-from'
import type { FastifyPluginAsync } from 'fastify'
import type { PrismaClient } from '../db'
import { AppError } from '../errors'
import { basicAuth } from '../instance'

/** Long, because some firewall actions (firmware, reconfigure) are slow. */
const TIMEOUT = 120_000

// What the browser sent that the firewall must not see: its own credentials,
// where it came from (OPNsense checks the referrer) and the routing header.
const DROPPED = ['cookie', 'authorization', 'origin', 'referer', 'x-instance-id']

/** Forward /api to the firewall named in X-Instance-Id, using its stored key. */
export const proxyRoutes: FastifyPluginAsync<{ db: PrismaClient }> = async (app, { db }) => {
  await app.register(replyFrom, {
    disableRequestLogging: true,
    retryMethods: [],
    undici: {
      // As in firewall.ts: certificates aren't verified in the PoC.
      connect: { rejectUnauthorized: false },
      headersTimeout: TIMEOUT,
      bodyTimeout: TIMEOUT,
    },
  })

  // Bodies are passed on as they arrive, whatever their type.
  app.removeAllContentTypeParsers()
  app.addContentTypeParser('*', (_request, payload, done) => done(null, payload))

  app.all('/api/*', async (request, reply) => {
    const id = request.headers['x-instance-id']
    if (typeof id !== 'string' || !id) throw new AppError(400, 'instance_required')
    const instance = await db.instance.findUnique({ where: { id } })
    if (!instance) throw new AppError(404, 'instance_not_found')
    if (!instance.enabled) throw new AppError(409, 'instance_disabled')

    return reply.from(request.url, {
      getUpstream: () => instance.url,
      rewriteRequestHeaders: (_request, headers) => {
        const forwarded = { ...headers }
        for (const name of DROPPED) delete forwarded[name]
        forwarded.authorization = basicAuth(instance.apiKey, instance.apiSecret)
        return forwarded
      },
      // The firewall sets a session cookie even for key requests.
      rewriteHeaders: (headers) => {
        const returned = { ...headers }
        delete returned['set-cookie']
        return returned
      },
      onError: (failed) => {
        const error = new AppError(502, 'firewall_unreachable')
        void failed.status(error.status).send(error.toBody())
      },
    })
  })
}
