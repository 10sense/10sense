import { effectScope, nextTick, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Talker, TalkerPeer } from '../../stores/traffic'
import { PEER_TTL, useTalkerHistory } from '../useTalkerHistory'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

const peer = (address: string, rate = 8): TalkerPeer => ({ address, rate, total: 100 })

function setup(...first: TalkerPeer[]) {
  const talker = (peers: TalkerPeer[]) =>
    ({ measuredAt: Date.now(), in: peers.length, out: 0, peers }) as Talker
  const host = ref(talker(first))
  const scope = effectScope()
  const history = scope.run(() => useTalkerHistory(host))!
  async function measure(...peers: TalkerPeer[]) {
    vi.advanceTimersByTime(2000)
    host.value = talker(peers)
    await nextTick()
  }
  return { ...history, measure }
}

describe('useTalkerHistory', () => {
  it('collects a sample of each measurement, also of idle ones', async () => {
    const { samples, measure } = setup(peer('a'))
    await measure()
    expect(samples.value.map((one) => one.in)).toEqual([1, 0])
  })

  it('keeps a peer that is gone for a while', async () => {
    const { peers, measure } = setup(peer('a'), peer('b'))
    await measure(peer('b'))
    expect(peers.value).toMatchObject([
      { address: 'a', rate: 0, total: 100, goneSince: Date.now() },
      { address: 'b', rate: 8, total: 200 },
    ])
    vi.advanceTimersByTime(PEER_TTL - 1000)
    expect(peers.value).toHaveLength(2)
    vi.advanceTimersByTime(1000)
    expect(peers.value.map(({ address }) => address)).toEqual(['b'])
  })

  it('takes back a peer that returns', async () => {
    const { peers, measure } = setup(peer('a'))
    await measure()
    await measure(peer('a'))
    expect(peers.value).toEqual([{ address: 'a', rate: 8, total: 200 }])
    vi.advanceTimersByTime(PEER_TTL)
    expect(peers.value).toHaveLength(1)
  })
})
