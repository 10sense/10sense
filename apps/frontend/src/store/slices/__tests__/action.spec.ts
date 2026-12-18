import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError, type AxiosResponse } from 'axios'
import { msg, text, type Message } from '@shared/i18n/message'
import { bus } from '@/lib/bus'
import { rendered } from '@/tests/messages'
import { actionSlice, applySlice, type ActionOptions } from '..'

type Verb = 'start' | 'stop'
type Args = [verb: Verb, name: string]
type Options = ActionOptions<Args>

const run = vi.fn<Options['run']>()
let emit = vi.spyOn(bus, 'emit')
beforeEach(() => {
  run.mockReset().mockResolvedValue(undefined)
  emit = vi.spyOn(bus, 'emit')
})
afterEach(() => emit.mockRestore())

const FAILED = 'It did not work.'
const makeAction = (options: Partial<Options> = {}) =>
  actionSlice<Args>({ failed: text(FAILED), run, ...options })
/** An action whose error is on screen. */
function makeShown(options: Partial<Options> = {}) {
  const action = makeAction(options)
  return { action, detach: action.attach() }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((...settle) => ([resolve, reject] = settle))
  return { promise, resolve, reject }
}

const notifications = () => emit.mock.calls.map((call: unknown[]) => call[1])

describe('actionSlice', () => {
  it('runs the action and says what runs meanwhile', async () => {
    const answer = deferred<void>()
    run.mockReturnValueOnce(answer.promise)
    const action = makeAction({ key: (verb, name) => `${verb}/${name}` })
    expect(action).toMatchObject({ busy: false, running: null, error: null })
    const done = action.run('stop', 'dns')
    expect(run).toHaveBeenCalledExactlyOnceWith('stop', 'dns')
    expect(action).toMatchObject({ busy: true, running: 'stop/dns' })
    answer.resolve()
    expect(await done).toBe(true)
    expect(action).toMatchObject({ busy: false, running: null, error: null })
    expect(emit).not.toHaveBeenCalled()
  })

  it('notifies a success, with the texts of the call', async () => {
    const action = makeAction({ done: (verb, name) => text(`Did ${verb} ${name}.`) })
    await action.run('start', 'dns')
    expect(notifications()).toEqual([{ severity: 'success', message: text('Did start dns.') }])
  })

  describe('with a source to apply', () => {
    const make = (options: Partial<Options> = {}) => {
      const apply = applySlice({
        applied: 'routing.routes.apply.applied',
        id: 'apply:routes',
        run: async () => ({ status: 'ok' }),
      })
      return { apply, action: makeAction({ apply, ...options }) }
    }

    it('lists the success in the source instead of a toast', async () => {
      const { apply, action } = make({ done: text('Removed x.') })
      expect(await action.run('stop', 'x')).toBe(true)
      expect(apply.pending).toBe(true)
      expect(apply.changes).toEqual([{ severity: 'success', message: text('Removed x.') }])
      expect(emit).not.toHaveBeenCalled()
    })

    it('marks the source without a change when there is no `done`', async () => {
      const { apply, action } = make()
      await action.run('stop', 'x')
      expect(apply.pending).toBe(true)
      expect(apply.changes).toEqual([])
    })

    it('leaves the source alone, and notifies, when it fails', async () => {
      run.mockRejectedValueOnce(new Error('boom'))
      const { apply, action } = make({ done: text('Removed x.') })
      expect(await action.run('stop', 'x')).toBe(false)
      expect(apply.pending).toBe(false)
      expect(notifications()).toMatchObject([{ severity: 'danger' }])
    })
  })

  it('runs one action at a time', async () => {
    const answer = deferred<void>()
    run.mockReturnValueOnce(answer.promise)
    const action = makeAction()
    const first = action.run('start', 'a')
    expect(await action.run('start', 'b')).toBe(false)
    expect(run).toHaveBeenCalledTimes(1)
    expect(action.busy).toBe(true)
    answer.resolve()
    await first
    expect(await action.run('start', 'b')).toBe(true)
  })

  it.each<[string, Message[], string]>([
    [
      'with reasons',
      [text('It is in use.'), text('Try later.')],
      `${FAILED} It is in use. Try later.`,
    ],
    ['without a reason', [], FAILED],
  ])('reports a refusal %s', async (_, reasons, message) => {
    run.mockResolvedValueOnce(reasons)
    const { action } = makeShown({ done: text('Done.') })
    expect(await action.run('start', 'a')).toBe(false)
    expect(rendered(action.error)).toBe(message)
    expect(action.busy).toBe(false)
    expect(emit).not.toHaveBeenCalled()
  })

  it.each([
    ['an HTTP failure', new Error('down'), 'Check the connection to the firewall.'],
    [
      'a 403',
      new AxiosError('no', '403', undefined, undefined, { status: 403, data: {} } as AxiosResponse),
      'The API key lacks the privilege for this action.',
    ],
  ])('reports %s', async (_, error, cause) => {
    run.mockRejectedValueOnce(error)
    const { action } = makeShown({ failed: (verb, name) => text(`Could not ${verb} ${name}.`) })
    expect(await action.run('stop', 'dns')).toBe(false)
    expect(rendered(action.error)).toBe(`Could not stop dns. ${cause}`)
    expect(action.busy).toBe(false)
  })

  it('reports a failure in its own words', async () => {
    run.mockRejectedValueOnce(new Error('timeout'))
    const { action } = makeShown({
      failure: (error, what) => [what, text(String((error as Error).message))],
    })
    await action.run('stop', 'dns')
    expect(rendered(action.error)).toBe(`${FAILED} timeout`)
  })

  it('drops the error when it runs again, and when told', async () => {
    run.mockRejectedValue(new Error('down'))
    const { action } = makeShown()
    await action.run('start', 'a')
    const again = action.run('start', 'a')
    expect(action.error).toBeNull()
    await again
    expect(action.error).not.toBeNull()
    action.clear()
    expect(action.error).toBeNull()
  })

  const lost = { severity: 'danger', message: [text(FAILED), msg('errors.cause.unreachable')] }

  it('notifies a failure that is shown nowhere', async () => {
    run.mockRejectedValue(new Error('down'))
    const action = makeAction()
    expect(await action.run('start', 'a')).toBe(false)
    expect(action.error).toBeNull()
    expect(notifications()).toEqual([lost])
  })

  it('shows a failure as long as one of two shows it', async () => {
    run.mockRejectedValue(new Error('down'))
    const { action, detach } = makeShown()
    const detachOther = action.attach()
    detach()
    await action.run('start', 'a')
    expect(action.error).not.toBeNull()
    detachOther()
    expect(action.error).toBeNull()
    expect(emit).not.toHaveBeenCalled()
  })

  it.each<[string, (shown: ReturnType<typeof makeShown>) => void]>([
    ['another record is shown', ({ action }) => action.clear()],
    ['what showed it is gone', ({ detach }) => detach()],
    [
      'it is shown anew, by a later visit',
      ({ action, detach }) => {
        detach()
        action.attach()
      },
    ],
  ])('notifies the failure of a call that still runs when %s', async (_, leave) => {
    const answer = deferred<void>()
    run.mockReturnValueOnce(answer.promise)
    const shown = makeShown()
    const { action } = shown
    const done = action.run('start', 'a')
    leave(shown)
    expect(action.busy).toBe(true)
    answer.reject(new Error('down'))
    await done
    expect(action.error).toBeNull()
    expect(notifications()).toEqual([lost])

    // The next one is somebody's again.
    action.attach()
    run.mockRejectedValueOnce(new Error('down'))
    await action.run('start', 'a')
    expect(action.error).not.toBeNull()
    expect(emit).toHaveBeenCalledTimes(1)
  })

  it.each<[string, Partial<Options>]>([
    [
      'failed',
      {
        failed: () => {
          throw new Error('bug')
        },
      },
    ],
    [
      'failure',
      {
        run: () => Promise.reject(new Error('down')),
        failure: () => {
          throw new Error('bug')
        },
      },
    ],
  ])('is not busy for good when `%s` throws', async (_, options) => {
    const { action } = makeShown({ key: () => 'a', ...options })
    await expect(action.run('start', 'a')).rejects.toThrow('bug')
    expect(action).toMatchObject({ busy: false, running: null })
  })
})
