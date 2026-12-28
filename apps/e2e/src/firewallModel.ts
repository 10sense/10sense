import type { Exchange } from './recording'

/** `booting` answers, and says so in its system status. */
export type Phase = 'up' | 'down' | 'booting'

/** What a firmware job's log names itself by, by its request (`REQUEST` in upstream's scripts). */
const JOBS = {
  check: 'CHECK FOR UPDATES',
  update: 'UPDATE',
  upgrade: 'UPGRADE',
  cleanup: 'CLEANUP',
  connection: 'AUDIT CONNECTIVITY',
  health: 'AUDIT HEALTH',
  audit: 'AUDIT SECURITY',
  sync_plugins: 'SYNC',
  resync_plugins: 'RESYNC',
  install: 'INSTALL',
  remove: 'REMOVE',
  reinstall: 'REINSTALL',
  lock: 'LOCK',
  unlock: 'UNLOCK',
}
export type Job = keyof typeof JOBS

/** The job that a request starts. */
export const jobOf = (path: string): Job | null => {
  const name = /^\/api\/core\/firmware\/(\w+)(\/[^/]+)?$/.exec(path)?.[1]
  return name && name in JOBS ? (name as Job) : null
}

/** The version that an offered update installs. */
export const OFFERED = '99.1'

/** What the banner says while it boots. */
export const BOOTING_SAYS =
  'The system is currently booting. Not all services have been started yet.'

/** Upstream's banner while `/var/run/booting` is locked (SystemBootingStatus.php). */
const BOOTING = {
  systembooting: {
    title: 'System Booting',
    message: BOOTING_SAYS,
    status: 'WARNING',
    persistent: true,
    isBanner: true,
  },
}

/** A service's command. Its answer does not say whether the service came up. */
export const COMMAND = /\/service\/(start|stop|restart)(?:\/|$)/

/**
 * The state of the firewall that the replay plays, where the recorded answers
 * alone would never change.
 */
export class FirewallModel {
  #phase: Phase = 'up'
  /** The log of the last firmware job, and whether it holds the lock. Only booting clears it. */
  job: { log: string; locked: boolean } | null = null
  /**
   * What becomes of a request for a job, which is answered with "ok" whatever
   * happens: it runs until the test ends it, or is over at once if it is a
   * check; nothing starts; or another client's job has got in first.
   */
  starts: 'checks end' | 'job' | 'nothing' | 'other' = 'checks end'
  /** What the last check for updates found: as recorded, an update that reboots, a major one, or no result. */
  updates: 'recorded' | 'offered' | 'upgrade' | 'unchecked' = 'recorded'
  /** A package that is locked, and a plugin that is configured but not installed. */
  locked: string | null = null
  missing: string | null = null
  #jobs = 0

  get phase() {
    return this.#phase
  }
  set phase(phase: Phase) {
    this.#phase = phase
    if (phase === 'down') this.job = null
  }
  /** The user has no privilege for the system status, or its answer is no status. */
  status: 'readable' | 'denied' | 'unreadable' = 'readable'
  /**
   * Whether the services run, in place of what was recorded. A command that is
   * accepted changes it; when `dead`, it does not do what it was asked: nothing
   * comes up, and nothing stops.
   */
  service: { running: boolean; dead: boolean } | null = null

  /** A write to `path` was accepted. */
  wrote(path: string) {
    const job = jobOf(path)
    if (job && this.starts === 'other') this.run('cleanup')
    else if (job && this.starts !== 'nothing') {
      this.run(job)
      // These delete the result of the check (`firmware flush`).
      if (job === 'update' || job === 'upgrade') this.updates = 'unchecked'
      if (job === 'check') {
        this.updates = 'recorded'
        if (this.starts === 'checks end') this.end()
      }
    }
    const command = COMMAND.exec(path)?.[1]
    if (command && this.service) this.service.running = this.service.dead === (command === 'stop')
  }

  /** A job begins, of this client or another. Its header has a time of its own (config.sh). */
  run(job: Job) {
    const header = `***GOT REQUEST TO ${JOBS[job]}***\nCurrently running fuzz at ${++this.#jobs}\n`
    this.job = { log: header, locked: true }
  }

  /** The job ends, having said so or not. */
  end(said = '***DONE***\n') {
    this.write(said)
    if (this.job) this.job.locked = false
  }

  /** The job writes `lines` to its log. */
  write(lines: string) {
    if (this.job) this.job.log += lines
  }

  /** The answer in the state it is in; undefined when the recorded one holds. */
  answer(path: string, recorded?: Exchange): { status?: number; body: string } | undefined {
    if (path === '/api/core/firmware/running')
      return { body: JSON.stringify({ status: this.job?.locked ? 'busy' : 'ready' }) }
    if (path === '/api/core/firmware/upgradestatus') return { body: this.#jobStatus() }
    if (/^\/api\/core\/firmware\/details\//.test(path)) return { body: '{"details":"fuzz"}' }
    if (!recorded) return undefined
    const { body } = recorded
    if (path === '/api/core/firmware/info' && (this.locked || this.missing))
      return { body: this.#info(body) }
    if (path === '/api/core/firmware/status' && this.updates !== 'recorded')
      return {
        body:
          this.updates === 'offered'
            ? offer(body)
            : this.updates === 'upgrade'
              ? major(body)
              : unchecked(body),
      }
    if (path === '/api/core/system/status') {
      if (this.status === 'denied') return { status: 403, body: '{}' }
      if (this.status === 'unreadable') return { body: '"fuzz"' }
      if (this.phase === 'booting')
        return { body: JSON.stringify({ ...JSON.parse(body), subsystems: BOOTING }) }
    }
    if (!this.service) return undefined
    const { running } = this.service
    if (/\/service\/status$/.test(path))
      return {
        body: JSON.stringify({ ...JSON.parse(body), status: running ? 'running' : 'stopped' }),
      }
    if (path === '/api/core/service/search') {
      const list = JSON.parse(body) as { rows: object[] }
      const rows = list.rows.map((row) => ({ ...row, running: running ? 1 : 0 }))
      return { body: JSON.stringify({ ...list, rows }) }
    }
    return undefined
  }

  #info(body: string): string {
    const info = JSON.parse(body) as Record<'package' | 'plugin', { name: string }[]>
    const mark = (list: { name: string }[], name: string | null, change: object) =>
      list.map((entry) => (entry.name === name ? { ...entry, ...change } : entry))
    return JSON.stringify({
      ...info,
      package: mark(info.package, this.locked, { locked: '1' }),
      plugin: mark(info.plugin, this.missing, { configured: '1' }),
    })
  }

  /** As upgradestatusAction reads it off the log. */
  #jobStatus(): string {
    const log = this.job?.log.trim() ?? ''
    const status = !log
      ? 'error'
      : log.includes('***DONE***')
        ? 'done'
        : log.includes('***REBOOT***')
          ? 'reboot'
          : 'running'
    return JSON.stringify({ status, log })
  }
}

/** The firmware status with an update that reboots (statusAction). */
function offer(body: string): string {
  const change = { name: 'opnsense', repository: 'OPNsense' }
  return JSON.stringify({
    ...JSON.parse(body),
    status: 'update',
    status_reboot: '1',
    product_target: 'opnsense',
    upgrade_packages: [{ ...change, current_version: '1.0', new_version: OFFERED }],
    all_packages: { opnsense: { ...change, reason: 'upgrade', old: '1.0', new: OFFERED } },
  })
}

/** The firmware status with a new major release. */
function major(body: string): string {
  const set = { name: 'base', repository: 'OPNsense', size: '1' }
  return JSON.stringify({
    ...JSON.parse(body),
    status: 'upgrade',
    status_reboot: '1',
    upgrade_major_version: OFFERED,
    upgrade_major_message: '<p>fuzz</p>',
    upgrade_sets: [{ ...set, current_version: '1.0', new_version: OFFERED }],
  })
}

/** The firmware status without the result of a check. */
function unchecked(body: string): string {
  const { product, status_msg } = JSON.parse(body) as { product: object; status_msg: string }
  return JSON.stringify({
    product: { ...product, product_check: null },
    status: 'none',
    status_msg,
  })
}
