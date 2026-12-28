import type { Exchange } from './recording'

/** `booting` answers, and says so in its system status. */
export type Phase = 'up' | 'down' | 'booting'

/** A firmware job starts here: the request its log names itself by (launcher.sh, `REQUEST`). */
const JOBS: Record<string, string> = {
  '/api/core/firmware/check': 'CHECK FOR UPDATES',
  '/api/core/firmware/update': 'UPDATE',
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
  /** What the last check for updates found: nothing recorded, an update that reboots, or no result. */
  updates: 'recorded' | 'offered' | 'unchecked' = 'recorded'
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
    const request = JOBS[path]
    if (request) {
      // Each has a header of its own: its time tells it from the one before (config.sh).
      const header = `***GOT REQUEST TO ${request}***\nCurrently running fuzz at ${++this.#jobs}\n`
      const check = request !== 'UPDATE'
      this.job = { log: check ? `${header}***DONE***` : header, locked: !check }
      // An update deletes the result of the check (`firmware flush`).
      this.updates = check ? 'recorded' : 'unchecked'
    }
    const command = COMMAND.exec(path)?.[1]
    if (command && this.service) this.service.running = this.service.dead === (command === 'stop')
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
    if (!recorded) return undefined
    const { body } = recorded
    if (path === '/api/core/firmware/status' && this.updates !== 'recorded')
      return { body: this.updates === 'offered' ? offer(body) : unchecked(body) }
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

/** The firmware status without the result of a check. */
function unchecked(body: string): string {
  const { product, status_msg } = JSON.parse(body) as { product: object; status_msg: string }
  return JSON.stringify({
    product: { ...product, product_check: null },
    status: 'none',
    status_msg,
  })
}
