import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { isAxiosError } from 'axios'
import { msg, text, type Message } from '@shared/i18n/message'
import {
  ActionAnswerSchema,
  ServicesAnswerSchema,
  VersionAnswerSchema,
  type ServiceRow,
} from '@shared/zod/settings/high-availability/status.dto'
import { getJson, postJson, type GetPath, type PostPath } from '@/lib/api'
import { failure, isProxyNoAnswer } from '@/lib/apiErrors'
import { bus } from '@/lib/bus'
import { actionSlice, listSlice } from '@/store/slices'

/** One service on the backup firewall. */
export interface Service {
  /**
   * Unique, and safe in the drawer's URL once encoded: the name, and the
   * instance after it. Upstream's `uid` is the same, but two services can
   * share it ("a_b" with no instance, "a" with instance "b").
   */
  key: string
  name: string
  /** Empty for a service that has one instance. */
  instance: string
  /** Falls back to the name. */
  description: string
  running: boolean
  /**
   * Not for services that the firewall cannot tell the state of (the packet filter),
   * nor for the locked ones: stopping the peer's web GUI ends the XML-RPC server
   * that this firewall talks to. Upstream's own page offers Stop for them (bug).
   */
  canStop: boolean
}

/** The backup firewall's versions, when it answered. */
export interface Peer {
  firmware: string
  base: string
  kernel: string
  /** Its firmware is not the one of this firewall. False when this one's is not known. */
  differs: boolean
}

export type ServiceAction = 'start' | 'stop' | 'restart'

/** What the user asked for: one service, or every service the backup firewall lists. */
export type Command = { action: 'restart_all' } | { action: ServiceAction; service: Service }

/**
 * Every action first pushes the configuration to the backup firewall and
 * answers once it is done; "restart all" restarts the services one after
 * another. The default timeout of 15 s is far too short.
 */
const ACTION_TIMEOUT = 10 * 60_000

/**
 * The firewall asks the backup firewall before it answers, and gives up after
 * 130 s at most: configd's 10 s to connect and 120 s to run the script.
 */
const READ_TIMEOUT = 150_000

const read = (path: GetPath) => getJson(path, undefined, undefined, { timeout: READ_TIMEOUT })

/** A service without an instance has no `service_id` segment: that is what upstream's default `null` is for. */
const paths = {
  start: {
    service: '/core/hasync_status/start/{service}',
    instance: '/core/hasync_status/start/{service}/{service_id}',
  },
  stop: {
    service: '/core/hasync_status/stop/{service}',
    instance: '/core/hasync_status/stop/{service}/{service_id}',
  },
  restart: {
    service: '/core/hasync_status/restart/{service}',
    instance: '/core/hasync_status/restart/{service}/{service_id}',
  },
} as const satisfies Record<ServiceAction, Record<string, PostPath>>

const failed = (command: Command, name: string): Message => {
  switch (command.action) {
    case 'start':
      return msg('settings.high_availability.status.errors.start', { service: name })
    case 'stop':
      return msg('settings.high_availability.status.errors.stop', { service: name })
    case 'restart':
      return msg('settings.high_availability.status.errors.restart', { service: name })
    case 'restart_all':
      return msg('settings.high_availability.status.errors.restart_all')
  }
}

const label = (command: Command) =>
  command.action === 'restart_all' ? '' : command.service.description

/**
 * The result is not known: no answer arrived (a timeout, the web server giving
 * up, the multi-admin proxy after its 120 s, a dropped connection), or the
 * firewall's own limits were reached.
 */
class UnknownResult extends Error {
  /** The firewall's own words, if it had any. */
  constructor(readonly detail?: string) {
    super(detail ?? 'unknown result')
  }
}

const isNoAnswer = (error: unknown) =>
  error instanceof UnknownResult ||
  isProxyNoAnswer(error) ||
  (isAxiosError(error) && (error.response === undefined || error.response.status === 504))

/** The XML-RPC client's own failures: it gave up, or could not read what the peer said. */
const isClientFailure = (message: string) => /^(fetch|parse) error/i.test(message)

/** PHP's `htmlspecialchars` leaves these; one pass, so `&amp;lt;` is `&lt;`. */
const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const decodeEntities = (value: string) =>
  value.replace(/&(#\d+|#x[\da-f]+|[a-z]+);/gi, (match, name: string) => {
    if (name.startsWith('#')) {
      const code =
        name[1]?.toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1))
      return Number.isInteger(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match
    }
    return entities[name.toLowerCase()] ?? match
  })

function toServices(rows: ServiceRow[]): Service[] {
  const used = new Set<string>()
  return rows.map(({ name, description, id, status, nocheck, locked }) => {
    const instance = id ?? ''
    const base = instance ? `${name}_${instance}` : name
    let key = base
    for (let n = 2; used.has(key); n++) key = `${base}~${n}`
    used.add(key)
    return {
      key,
      name,
      instance,
      // Upstream escapes the description of some services (OpenVPN, WireGuard).
      description: decodeEntities(description || name),
      running: Boolean(status),
      canStop: !nocheck && !locked,
    }
  })
}

/** The services of the backup firewall (OPNsense\Core\Api\HasyncStatusController). */
export const useHasyncStatusStore = defineStore('settings/hasync-status', () => {
  /** Whether the backup firewall has answered a versions request yet. */
  const hasAnswered = ref(false)

  /** None when the backup firewall did not answer, else one. */
  const versions = listSlice<Peer>({
    loadFailed: msg('settings.high_availability.status.errors.load_versions'),
    async fetch() {
      const { response } = VersionAnswerSchema.parse(await read('/core/hasync_status/version'))
      hasAnswered.value = true
      if (!response) return []
      const { firmware, base, kernel } = response
      return [
        {
          firmware: firmware.version,
          base: base.version,
          kernel: kernel.version,
          differs: firmware._my_version !== undefined && firmware.version !== firmware._my_version,
        },
      ]
    },
  })

  const peer = computed(() => versions.rows[0] ?? null)

  /**
   * What is known of the backup firewall. A failed request is none of these: it
   * is `versions.error`, and the connection stays as it was.
   */
  const connection = computed(() => {
    if (peer.value) return 'connected'
    return hasAnswered.value ? 'unreachable' : 'unknown'
  })

  const services = listSlice<Service>({
    loadFailed: msg('settings.high_availability.status.errors.load'),
    async fetch() {
      // Without an answer to the versions there is nobody to ask, and the
      // service list of an unreachable peer is empty, not "no services".
      if (!peer.value) return []
      return toServices(ServicesAnswerSchema.parse(await read('/core/hasync_status/services')).rows)
    },
  })

  /** A load has finished, so that "not found" is not said of a service that has not been asked for. */
  const isLoaded = ref(false)

  /** The loads under way: each is two requests, with a moment between them when neither runs. */
  let loads = 0
  /**
   * Whether the backup firewall had no services when the last load ended; null
   * when it was not connected then, which says nothing of its services now.
   */
  const hadNone = ref<boolean | null>(null)
  /** Whether it has no services. Only an answer says so, and a reload keeps the last one. */
  const empty = computed(() => (services.rows.length > 0 ? false : hadNone.value))

  /** The versions, then the services if the backup firewall answered. */
  async function load() {
    loads++
    try {
      await versions.load()
      await services.load()
      isLoaded.value = true
    } finally {
      loads--
      // Only an answer says so: a load that failed keeps the last.
      if (loads === 0 && !loadError.value)
        hadNone.value = peer.value ? services.rows.length === 0 : null
    }
  }

  const loadError = computed(() => versions.error ?? services.error)

  /** One at a time, so that two requests never push and restart over each other. */
  const act = actionSlice<[command: Command]>({
    failed: (command) => failed(command, label(command)),
    key: (command) =>
      command.action === 'restart_all' ? 'restart_all' : `${command.action}:${command.service.key}`,
    failure: (error, what) =>
      isNoAnswer(error)
        ? [
            msg('settings.high_availability.status.errors.no_answer'),
            ...(error instanceof UnknownResult && error.detail ? [text(error.detail)] : []),
          ]
        : failure(error, what),
    async run(command) {
      try {
        const request =
          command.action === 'restart_all'
            ? postJson('/core/hasync_status/restart_all', {}, undefined, {
                timeout: ACTION_TIMEOUT,
              })
            : postService(command.action, command.service)
        const answer = await request
        // The firewall's script gave up (configd waits 120 s), and says nothing.
        if (answer === null || answer === undefined || answer === '') throw new UnknownResult()
        const { status, message, response } = ActionAnswerSchema.parse(answer)
        if (status !== 'ok') {
          if (message && isClientFailure(message)) throw new UnknownResult(message)
          return message ? [text(message)] : []
        }
        if (command.action === 'restart_all') {
          // The firewall read the list and sent the restarts; it checks none of them.
          bus.emit('notify', {
            severity: 'info',
            message: msg('settings.high_availability.status.notify.restart_all'),
          })
          return
        }
        // `false`: there was no peer to ask.
        if (typeof response !== 'string') {
          return [msg('settings.high_availability.status.errors.no_peer_answer')]
        }
        // Its own sentence: "has been stopped", but also "Could not find unknown service".
        if (response)
          bus.emit('notify', { severity: 'info', message: text(decodeEntities(response)) })
      } finally {
        // Also after a refusal or a missing answer: what happened is not known.
        // The peer may be gone (restarting its web GUI), which the versions tell.
        await load()
      }
    },
  })

  return { versions, peer, connection, services, empty, isLoaded, load, loadError, act }
})

function postService(action: ServiceAction, { name, instance }: Service): Promise<unknown> {
  const options = { timeout: ACTION_TIMEOUT }
  return instance
    ? postJson(paths[action].instance, {}, { service: name, service_id: instance }, options)
    : postJson(paths[action].service, {}, { service: name }, options)
}
