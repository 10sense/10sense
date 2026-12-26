import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref, type EffectScope } from 'vue'
import { useBackgroundPoll, type BackgroundPollOptions } from '../useBackgroundPoll'

let visibility: DocumentVisibilityState
let scope: EffectScope
/** Ends the rounds under way, oldest first. */
let finish: (() => void)[]
const poll = vi.fn(() => new Promise<void>((resolve) => finish.push(resolve)))

function setVisibility(state: DocumentVisibilityState) {
  visibility = state
  document.dispatchEvent(new Event('visibilitychange'))
}
const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms)
const start = (options?: BackgroundPollOptions) =>
  scope.run(() => useBackgroundPoll(poll, 1000, options))!

beforeEach(() => {
  vi.useFakeTimers()
  visibility = 'visible'
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
  scope = effectScope()
  finish = []
  poll.mockClear()
})
afterEach(() => {
  scope.stop()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('useBackgroundPoll', () => {
  it('waits for a slow round, the first one too, and for the interval after it', async () => {
    start()
    expect(poll).toHaveBeenCalledOnce()
    await tick(5000)
    expect(poll).toHaveBeenCalledOnce()

    finish.shift()!()
    await tick(999)
    expect(poll).toHaveBeenCalledOnce()
    await tick(1)
    expect(poll).toHaveBeenCalledTimes(2)
    await tick(5000)
    expect(poll).toHaveBeenCalledTimes(2)
  })

  it('starts no round beside one under way when the tab is hidden and shown', async () => {
    start()
    setVisibility('hidden')
    await tick(3000)
    setVisibility('visible')
    await tick(3000)
    expect(poll).toHaveBeenCalledOnce()

    finish.shift()!()
    await tick(1000)
    expect(poll).toHaveBeenCalledTimes(2)
  })

  it('stops when the round under way ends in a hidden tab, and polls at once when it is shown', async () => {
    start()
    setVisibility('hidden')
    await tick()
    finish.shift()!()
    await tick(5000)
    expect(poll).toHaveBeenCalledOnce()

    setVisibility('visible')
    await tick()
    expect(poll).toHaveBeenCalledTimes(2)
  })

  it('polls in a hidden tab with whileHidden', async () => {
    start({ whileHidden: true })
    setVisibility('hidden')
    await tick()
    finish.shift()!()
    await tick(1000)
    expect(poll).toHaveBeenCalledTimes(2)
  })

  it('polls only while enabled, at once when that begins', async () => {
    const enabled = ref(false)
    start({ enabled })
    await tick(5000)
    expect(poll).not.toHaveBeenCalled()
    enabled.value = true
    await nextTick()
    expect(poll).toHaveBeenCalledOnce()
  })

  it('polls at once on restart, and starts the interval over', async () => {
    const { restart } = start()
    finish.shift()!()
    await tick(900)
    restart()
    await tick()
    expect(poll).toHaveBeenCalledTimes(2)
    finish.shift()!()
    await tick(999)
    expect(poll).toHaveBeenCalledTimes(2)
    await tick(1)
    expect(poll).toHaveBeenCalledTimes(3)
  })

  it('polls again right after the round under way on restart: that one may have read the state before', async () => {
    const { restart } = start()
    restart()
    await tick()
    expect(poll).toHaveBeenCalledOnce()
    finish.shift()!()
    await tick()
    expect(poll).toHaveBeenCalledTimes(2)
    // Once only.
    finish.shift()!()
    await tick(999)
    expect(poll).toHaveBeenCalledTimes(2)
  })

  describe('the promise of restart', () => {
    /** Restarts, and says when that has resolved. */
    function restarted({ restart }: ReturnType<typeof start>) {
      const done = vi.fn()
      void restart().then(done)
      return done
    }

    it('resolves when the round has ended', async () => {
      const background = start()
      finish.shift()!()
      await tick(500)
      const done = restarted(background)
      await tick(5000)
      expect(poll).toHaveBeenCalledTimes(2)
      expect(done).not.toHaveBeenCalled()
      finish.shift()!()
      await tick()
      expect(done).toHaveBeenCalledOnce()
    })

    it('waits for the round after the one under way', async () => {
      const done = restarted(start())
      await tick()
      finish.shift()!()
      await tick()
      expect(poll).toHaveBeenCalledTimes(2)
      expect(done).not.toHaveBeenCalled()
      finish.shift()!()
      await tick()
      expect(done).toHaveBeenCalledOnce()
    })

    it('resolves at once while paused, also when a round from before is under way', async () => {
      const done = restarted(start({ enabled: false }))
      await tick()
      expect(done).toHaveBeenCalledOnce()
      expect(poll).not.toHaveBeenCalled()

      const enabled = ref(true)
      const background = start({ enabled })
      enabled.value = false
      const doneUnderWay = restarted(background)
      await tick()
      expect(poll).toHaveBeenCalledOnce()
      expect(doneUnderWay).toHaveBeenCalledOnce()
    })

    it('resolves with the round under way when the scope ends meanwhile, and at once after', async () => {
      const background = start()
      const done = restarted(background)
      await tick()
      scope.stop()
      finish.shift()!()
      await tick()
      expect(poll).toHaveBeenCalledOnce()
      expect(done).toHaveBeenCalledOnce()

      const doneAfter = restarted(background)
      await tick()
      expect(doneAfter).toHaveBeenCalledOnce()
      expect(poll).toHaveBeenCalledOnce()
    })
  })

  it('counts the interval from the start of a round with `fromStart`, and follows a longer one at once', async () => {
    start({ fromStart: true })
    await tick(400)
    finish.shift()!()
    await tick(599)
    expect(poll).toHaveBeenCalledOnce()
    await tick(1)
    expect(poll).toHaveBeenCalledTimes(2)

    await tick(3000)
    expect(poll).toHaveBeenCalledTimes(2)
    finish.shift()!()
    await tick()
    expect(poll).toHaveBeenCalledTimes(3)
  })

  it('ends with its scope, also when a round is under way', async () => {
    start()
    scope.stop()
    finish.shift()!()
    await tick(5000)
    expect(poll).toHaveBeenCalledOnce()
  })
})
