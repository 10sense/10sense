import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { tryOnScopeDispose } from '@vueuse/core'
import { isAxiosError } from 'axios'
import type { ParseKeys } from 'i18next'
import { msg, type Message } from '@shared/i18n/message'
import { StatusResultSchema } from '@shared/zod/common.dto'
import {
  FirmwareJobStatusSchema,
  FirmwareRunningSchema,
  type FirmwareJobStatus,
} from '@shared/zod/settings/updates/job.dto'
import { getJson, postJson, type PostPath } from '@/lib/api'
import { failure, isDenied as isForbidden, isProxyNoAnswer } from '@/lib/apiErrors'
import { failInOutage } from '@/lib/apiOutage'
import { bus } from '@/lib/bus'
import { useSystemInformationStore } from '@/store/systemInformation'

// The firmware job (OPNsense\Core\Api\FirmwareController). The firewall runs
// one at a time, so this one store serves every Updates tab.
//
// What upstream does not tell, and how this store copes:
// - A POST answers "ok" even if the job was not started because another one
//   holds the lock. So `running` is asked before the POST, and after it the
//   log has to show a new job.
// - `upgradestatus` reads one log that outlives its job. A job is recognized
//   by the header of its log (request and time of start).
// - A job has no exit code: "done" means that it ended, not that it worked.
// - The status "error" only means that the log is empty: no job has run since
//   the firewall booted, or configd (which reads it) is down.
// - `running` takes the lock for a moment, and a job that starts just then is
//   silently lost. So it is asked again only while it does not answer.

/** Poll this often (ms) while the log grows: enough to see it move. */
export const POLL_MIN = 1000
/**
 * Without news polls get rarer, up to this (ms). A job that reboots announces it
 * in its log only 5 s before the shutdown (`output_reboot`): a poll and its
 * answer have to fit in there.
 */
export const POLL_MAX = 3000
const BACKOFF = 1.5
/** Shorter than the app's default (ms), so a dead connection is noticed sooner. */
const POLL_TIMEOUT = 10_000
const POLL = { timeout: POLL_TIMEOUT }
/** Starting a job handles no answer itself (see `post`). */
const START = { retry: false }
/** A web GUI restart takes a few polls or checks (about 12 s); more than that is worth telling. */
const RECONNECTING_AFTER = 5
/**
 * Polls without a useful answer before giving up: 10 minutes or more. During an
 * outage the poll under way waits, and the outage's checks count instead
 * (`api:retrying`), every 5 s. Reboots after an update take several minutes.
 * Polls are counted rather than minutes, so a laptop that slept does not give up at once.
 */
export const MAX_SILENT_POLLS = 200
/** Polls (about 30 s) without a new log before asking whether the job started. */
const START_POLLS = 10
/** Polls (about 30 s) without new output before asking whether the job still runs. */
const QUIET_POLLS = 10

type PackageAction = 'install' | 'remove' | 'reinstall' | 'lock' | 'unlock'
type FirewallAction =
  | 'check'
  | 'update'
  | 'upgrade'
  | 'sync_plugins'
  | 'resync_plugins'
  | 'cleanup'
  | 'connection'
  | 'health'
  | 'audit'
export type FirmwareAction = PackageAction | FirewallAction
export type FirmwareRequest = [action: FirewallAction] | [action: PackageAction, name: string]

/** `request` is what the job's log calls it: ***GOT REQUEST TO <request>***. */
const actions: Record<
  PackageAction | FirewallAction,
  { path: PostPath; request: string; title: ParseKeys }
> = {
  check: {
    path: '/core/firmware/check',
    request: 'CHECK FOR UPDATES',
    title: 'settings.updates.job.titles.check',
  },
  update: {
    path: '/core/firmware/update',
    request: 'UPDATE',
    title: 'settings.updates.job.titles.update',
  },
  upgrade: {
    path: '/core/firmware/upgrade',
    request: 'UPGRADE',
    title: 'settings.updates.job.titles.upgrade',
  },
  install: {
    path: '/core/firmware/install/{pkg_name}',
    request: 'INSTALL',
    title: 'settings.updates.job.titles.install',
  },
  remove: {
    path: '/core/firmware/remove/{pkg_name}',
    request: 'REMOVE',
    title: 'settings.updates.job.titles.remove',
  },
  reinstall: {
    path: '/core/firmware/reinstall/{pkg_name}',
    request: 'REINSTALL',
    title: 'settings.updates.job.titles.reinstall',
  },
  lock: {
    path: '/core/firmware/lock/{pkg_name}',
    request: 'LOCK',
    title: 'settings.updates.job.titles.lock',
  },
  unlock: {
    path: '/core/firmware/unlock/{pkg_name}',
    request: 'UNLOCK',
    title: 'settings.updates.job.titles.unlock',
  },
  sync_plugins: {
    path: '/core/firmware/sync_plugins',
    request: 'SYNC',
    title: 'settings.updates.job.titles.sync_plugins',
  },
  resync_plugins: {
    path: '/core/firmware/resync_plugins',
    request: 'RESYNC',
    title: 'settings.updates.job.titles.resync_plugins',
  },
  // The audits (upstream's "Run an audit"): firmware jobs that only report.
  cleanup: {
    path: '/core/firmware/cleanup',
    request: 'CLEANUP',
    title: 'settings.updates.job.titles.cleanup',
  },
  connection: {
    path: '/core/firmware/connection',
    request: 'AUDIT CONNECTIVITY',
    title: 'settings.updates.job.titles.connection',
  },
  health: {
    path: '/core/firmware/health',
    request: 'AUDIT HEALTH',
    title: 'settings.updates.job.titles.health',
  },
  audit: {
    path: '/core/firmware/audit',
    request: 'AUDIT SECURITY',
    title: 'settings.updates.job.titles.audit',
  },
}

/**
 * - `idle`: no job has been seen.
 * - `starting`: asked for; the firewall has not begun it yet.
 * - `done`: it ended. Whether it worked is only in its output.
 * - `rebooted`: it rebooted the firewall, which answers again.
 * - `failed`: it did not start, did not finish, or its result is unknown;
 *   `error` says which.
 */
export type FirmwareJobState =
  | 'idle'
  | 'starting'
  | 'running'
  | 'rebooting'
  | 'done'
  | 'rebooted'
  | 'failed'

/** The log's first two lines, "" for an empty log. */
const headerOf = (log: string) => log.split('\n', 2).join('\n')

/** A log that has just begun can have only a part of its header. */
const sameHeader = (a: string, b: string) => a.startsWith(b) || b.startsWith(a)

const isDenied = (error: unknown) =>
  isForbidden(error) || (isAxiosError(error) && error.response?.status === 401)

/**
 * Whether the firewall certainly refused a POST. Without an answer, or with a
 * gateway error (the multi-admin proxy's has an `errorMessage` too), the job
 * may have started.
 */
function isRefusal(error: unknown) {
  if (!isAxiosError(error) || !error.response || isProxyNoAnswer(error)) return false
  const { status, data } = error.response as { status: number; data: unknown }
  return status < 500 || (!!data && typeof data === 'object' && 'errorMessage' in data)
}

async function readStatus(): Promise<FirmwareJobStatus> {
  return FirmwareJobStatusSchema.parse(
    await getJson('/core/firmware/upgradestatus', undefined, undefined, POLL)
  )
}

/** Whether a job holds the lock. Throws when configd does not answer. */
async function isLocked(): Promise<boolean> {
  const { status } = FirmwareRunningSchema.parse(
    await getJson('/core/firmware/running', undefined, undefined, POLL)
  )
  return status === 'busy'
}

export const useFirmwareJobStore = defineStore('settings-updates-job', () => {
  const status = ref<FirmwareJobState>('idle')
  const title = ref<Message | null>(null)
  /** What the job does; null for someone else's job. */
  const action = ref<FirmwareAction | null>(null)
  /** The job's output so far, verbatim. */
  const log = ref('')
  /** Why the job failed, or why the one asked for was not started. */
  const error = ref<Message[] | null>(null)
  /** Polls, and checks of an outage, in a row that told nothing about the job. */
  const silentPolls = ref(0)

  /** The firewall has not yet answered whether a job runs, and did not when asked. */
  const unanswered = ref(false)

  const underWay = computed(() => ['starting', 'running', 'rebooting'].includes(status.value))
  /** No job can be started: one is under way, or may be. */
  const busy = computed(() => underWay.value || unanswered.value)
  const reconnecting = computed(
    () =>
      unanswered.value ||
      ((status.value === 'starting' || status.value === 'running') &&
        silentPolls.value >= RECONNECTING_AFTER)
  )

  // Not state: the bookkeeping of the polling, which nothing renders.

  /** A new number makes everything in flight stale. */
  let chain = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let delay = POLL_MIN
  let followers = 0
  /** `start` is talking to the firewall, so there is nothing to poll yet. */
  let posting = false
  /** What waits for an answer now, for the checks of an outage to count. */
  let asking: 'job' | 'whether' | null = null
  /** The header of the log before the job. */
  let before = ''
  /** What the log of the job asked for calls itself; "" for someone else's job. */
  let expected = ''
  /** The header of the job's own log, once seen. */
  let header = ''
  /**
   * The header of the log when the lock was found busy at page open or at a
   * start, "" if unknown. A log that is still this one, complete, with the lock
   * free again, belongs to no job: the lock was only held for a moment.
   */
  let seen = ''
  /** The last look at the log showed output: the firewall answers, with a log. */
  let answered = false
  /** Puts the state back as it was before the question gave up. */
  let undoGiveUp: (() => void) | undefined
  /** Polls in a row that showed nothing new. */
  let quietPolls = 0
  const callbacks = new Set<() => void>()
  const system = useSystemInformationStore()

  function stopPolling() {
    chain++
    asking = null
    clearTimeout(timer)
    unanswered.value = false
  }

  function schedule(task: (mine: number) => Promise<void>, news = false) {
    const mine = chain
    delay = news ? POLL_MIN : Math.min(delay * BACKOFF, POLL_MAX)
    timer = setTimeout(() => void task(mine), delay)
  }

  function resumePolling() {
    stopPolling()
    delay = POLL_MIN
    if (followers > 0 && underWay.value) void poll(chain)
  }

  function reset(next: FirmwareJobState, name: Message, what: FirmwareAction | null = null) {
    status.value = next
    title.value = name
    action.value = what
    log.value = ''
    error.value = null
    silentPolls.value = 0
    quietPolls = 0
    header = ''
    seen = ''
    undoGiveUp = undefined
  }

  /**
   * The header of the log if it is complete now, else "" (also if it cannot be
   * read). Only a complete log can be mistaken for the job of a false busy: a
   * log that is still open, and later closes, is a real job's.
   */
  async function peekComplete() {
    try {
      const { status: state, log: text } = await readStatus()
      return state === 'done' ? headerOf(text) : ''
    } catch {
      return ''
    }
  }

  /** Someone else's job runs, or got in first. */
  function adopt(reason: Message | null) {
    reset('running', msg('settings.updates.job.titles.other'))
    error.value = reason && [reason]
    expected = ''
  }

  /** `ended` is false if no job ended: there is nothing new to load. */
  function end(
    state: 'done' | 'rebooted' | 'failed',
    reason: Message[] | null = null,
    ended = true
  ) {
    stopPolling()
    status.value = state
    if (reason) error.value = reason
    silentPolls.value = 0
    if (!ended) return
    // An update without a reboot changes the version too, and a check what there is to install.
    system.invalidate()
    for (const callback of callbacks) {
      try {
        callback()
      } catch (e) {
        console.error(e)
      }
    }
  }

  const fail = (reason: ParseKeys) => end('failed', [msg(reason)])
  const refuse = (reason: Message[]) => end('failed', reason, false)

  /**
   * Starts a job. Resolves to whether the firewall was asked to: if not,
   * `error` says why. Follow `status` for what becomes of it.
   */
  async function start(...[action, name]: FirmwareRequest): Promise<boolean> {
    if (busy.value) return false
    const { path, request, title: key } = actions[action]
    stopPolling()
    reset('starting', msg(key, name === undefined ? undefined : { name }), action)
    posting = true
    try {
      return await post(path, name)
    } catch (e) {
      refuse(failure(e, msg('settings.updates.job.errors.start')))
      return false
    } finally {
      posting = false
      if (underWay.value) {
        expected = status.value === 'starting' ? request : ''
        resumePolling()
      }
    }
  }

  async function post(path: PostPath, name: string | undefined): Promise<boolean> {
    // In this order: a job that starts in between is then in `before`, and not
    // taken for the one asked for.
    // None of these may wait through an outage: the job would start long after
    // the user asked for it.
    if (await failInOutage(isLocked())) {
      const found = await failInOutage(peekComplete()).catch(() => '')
      adopt(msg('settings.updates.job.errors.other_job'))
      seen = found
      return false
    }
    before = headerOf((await failInOutage(readStatus())).log)
    // When configd drops a request it answers with an empty log, as it does
    // before any job has run: an empty log is believed only on a second look,
    // or an old log would pass for the new job's.
    if (!before) before = headerOf((await failInOutage(readStatus())).log)
    try {
      const params = name === undefined ? undefined : { pkg_name: name }
      // Always sent: no answer is taken for a job that may have started.
      const answer = StatusResultSchema.parse(await postJson(path, {}, params, START))
      if (answer.status === 'ok') return true
      refuse([msg('settings.updates.job.errors.not_started')])
      return false
    } catch (e) {
      if (isRefusal(e)) throw e
      return true
    }
  }

  async function poll(mine: number) {
    let news = false
    asking = 'job'
    try {
      news = await look(mine)
    } catch (e) {
      if (mine !== chain) return
      if (isDenied(e)) return refuse(failure(e, msg('settings.updates.job.errors.status')))
      answered = false
      silentPolls.value++
    }
    if (mine !== chain) return
    asking = null
    if (!givenUp()) schedule(poll, news)
  }

  /** Gives up on the job after too many silent polls. */
  function givenUp(): boolean {
    if (silentPolls.value < MAX_SILENT_POLLS) return false
    // A firewall that answered with the job's log was up: the job is what
    // did not end.
    refuse([
      msg(answered ? 'settings.updates.job.errors.no_end' : 'settings.updates.job.errors.lost'),
    ])
    return true
  }

  // A check of an outage has failed: the poll that waits through it is as silent
  // as one that failed.
  bus.on('api:retrying', ({ nextAt }) => {
    if (nextAt === null || !asking) return
    if (asking === 'whether') return void unansweredAgain()
    answered = false
    silentPolls.value++
    givenUp()
  })

  /** Returns whether there is news. Throws when the firewall does not answer. */
  async function look(mine: number): Promise<boolean> {
    const answer = await readStatus()
    if (mine !== chain) return false
    answered = answer.log !== ''
    if (status.value === 'rebooting') return lookForReboot(mine, answer)
    if (status.value === 'starting' && !(await hasStarted(mine, answer))) return false
    if (mine !== chain) return false
    return lookAtJob(mine, answer)
  }

  async function hasStarted(mine: number, answer: FirmwareJobStatus): Promise<boolean> {
    if (answer.log) silentPolls.value = 0
    const isNew = answer.log !== '' && (!before || !sameHeader(headerOf(answer.log), before))
    if (isNew) {
      if (answer.log.startsWith(`***GOT REQUEST TO ${expected}***`)) status.value = 'running'
      else adopt(msg('settings.updates.job.errors.other_job'))
      return true
    }
    if (++quietPolls < START_POLLS) return false
    const locked = await isLocked()
    if (mine !== chain) return false
    if (locked) adopt(msg('settings.updates.job.errors.other_job'))
    else refuse([msg('settings.updates.job.errors.not_started')])
    return false
  }

  async function lookAtJob(mine: number, answer: FirmwareJobStatus): Promise<boolean> {
    // The first look at someone else's job: it may not have replaced the log of
    // the one before yet.
    if (!header && !expected && answer.status === 'done') {
      const locked = await isLocked()
      if (mine !== chain) return false
      silentPolls.value = 0
      if (locked) return false
      if (seen && sameHeader(headerOf(answer.log), seen)) return falseBusy()
    }
    const changed = answer.log !== '' && answer.log !== log.value
    const taken = settle(answer, false)
    if (mine !== chain) return false
    if (changed && taken) {
      quietPolls = 0
      return true
    }
    if (answer.log && ++quietPolls % QUIET_POLLS !== 0) return false
    const locked = await isLocked()
    if (mine !== chain) return false
    silentPolls.value = 0
    if (locked) return false
    // Read once more: it may have ended since it was read.
    const last = await readStatus()
    if (mine === chain) settle(last, true)
    return false
  }

  /** The question on page open found the lock busy, but no job came of it. */
  function falseBusy(): false {
    // A start that met it posted nothing: say so, or the panel just goes blank.
    if (error.value) {
      log.value = ''
      refuse([msg('settings.updates.job.errors.not_started')])
      return false
    }
    stopPolling()
    status.value = 'idle'
    title.value = null
    log.value = ''
    error.value = null
    silentPolls.value = 0
    return false
  }

  /** Takes in the log of a job; `over` if it is known to run no more. */
  function settle(answer: FirmwareJobStatus, over: boolean): boolean {
    const found = headerOf(answer.log)
    if (!found) {
      if (over) fail('settings.updates.job.errors.result_unknown')
      return false
    }
    // A later job has replaced the log.
    if (header && !sameHeader(found, header)) {
      fail('settings.updates.job.errors.result_unknown')
      return true
    }
    // Shorter than the header known: a later job has begun to write over the
    // log. Taking it in would let that job's own header pass for this one's.
    if (found.length < header.length) {
      if (over) fail('settings.updates.job.errors.result_unknown')
      return false
    }
    header = found
    log.value = answer.log
    silentPolls.value = 0
    if (answer.status === 'done') end('done')
    else if (answer.status === 'reboot' && status.value !== 'rebooting') {
      status.value = 'rebooting'
      bus.emit('instance:reboot')
    } else if (over) fail('settings.updates.job.errors.interrupted')
    return true
  }

  /**
   * The reboot is over when the log of the job is gone, as only booting clears
   * it, or is another job's. An empty answer alone does not show that: configd,
   * which reads the log, stops before the web GUI and starts after it. And while
   * the job waits for the reboot it holds the lock.
   */
  async function lookForReboot(mine: number, answer: FirmwareJobStatus): Promise<boolean> {
    silentPolls.value++
    const latest = answer.log ? answer : await readAfterReboot()
    if (mine !== chain || !latest || latest.status === 'reboot') return false
    if (!latest.log || !sameHeader(headerOf(latest.log), header)) end('rebooted')
    // Still the job's own log: the firewall could not reboot, so the job went on
    // to its end.
    else if (latest.status === 'done') settle(latest, false)
    return false
  }

  /** Reads the log again, if the firewall is up and no job holds the lock. */
  async function readAfterReboot(): Promise<FirmwareJobStatus | null> {
    try {
      return (await isLocked()) ? null : await readStatus()
    } catch {
      return null // Counted as silent already.
    }
  }

  /**
   * Keeps the job up to date until the returned function is called: polls
   * while a job is under way, and only then. Finds out first whether one
   * already runs. FirmwareJobPanel does this; nothing else has to.
   */
  function follow(): () => void {
    if (++followers === 1) void attach()
    let following = true
    return () => {
      if (!following) return
      following = false
      if (--followers === 0) stopPolling()
    }
  }

  async function attach() {
    if (posting) return // `start` goes on by itself.
    if (underWay.value) return resumePolling()
    stopPolling()
    silentPolls.value = 0
    delay = POLL_MIN
    await probe(chain)
  }

  /** Finds out whether a job runs; asks until the firewall answers. */
  async function probe(mine: number) {
    asking = 'whether'
    try {
      const locked = await isLocked()
      if (mine !== chain) return
      const found = locked ? await peekComplete() : ''
      if (mine !== chain) return
      stopPolling()
      silentPolls.value = 0
      if (!locked) {
        undoGiveUp?.()
        undoGiveUp = undefined
        return
      }
      adopt(null)
      seen = found
      resumePolling()
    } catch (e) {
      if (mine !== chain) return
      // The page that may not ask reports its own failure to load.
      if (isDenied(e)) return stopPolling()
      asking = null
      if (unansweredAgain()) schedule(probe)
    }
  }

  /** Whether to go on asking. */
  function unansweredAgain(): boolean {
    unanswered.value = true
    if (++silentPolls.value < MAX_SILENT_POLLS) return true
    // The log of an earlier job stays, and so does what it was.
    // Kept from the first give-up: a second one would save the first's state.
    if (!undoGiveUp) {
      const earlier = { status: status.value, title: title.value, error: error.value }
      undoGiveUp = () => {
        status.value = earlier.status
        title.value = earlier.title
        error.value = earlier.error
      }
    }
    refuse([msg('settings.updates.job.errors.unanswered')])
    title.value ??= msg('settings.updates.job.titles.other')
    return false
  }

  /**
   * Forgets a job that has ended, so that a view opens without the output of
   * one that ran before it. A job under way, or one that may be, is kept.
   */
  function dismiss() {
    if (busy.value || status.value === 'idle') return
    status.value = 'idle'
    title.value = null
    action.value = null
    log.value = ''
    error.value = null
    silentPolls.value = 0
  }

  /**
   * Calls back each time a job has ended, well or not, so that data it may
   * have changed can be reloaded. Ends with the calling component, or with the
   * returned function.
   */
  function onFinished(callback: () => void): () => void {
    callbacks.add(callback)
    const stop = () => void callbacks.delete(callback)
    tryOnScopeDispose(stop)
    return stop
  }

  return {
    status,
    title,
    action,
    log,
    error,
    silentPolls,
    busy,
    reconnecting,
    start,
    follow,
    dismiss,
    onFinished,
  }
})
