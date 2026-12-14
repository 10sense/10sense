import { shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useIntervalFn } from '@vueuse/core'
import type { Talker, TalkerPeer } from '../stores/traffic'

/** How long (ms) a peer stays after it was last seen. */
export const PEER_TTL = 30_000
/** More than fit in the charts' minute. */
const MAX_SAMPLES = 60

export interface RecentPeer extends TalkerPeer {
  /** When (ms) a measurement first missed it; undefined while it is there. */
  goneSince?: number
}

/**
 * What the measurements of one host say from now on, as each has only the last
 * two seconds: its rates, and its peers, of which those that are gone stay a while.
 */
export function useTalkerHistory(host: MaybeRefOrGetter<Talker>) {
  /** Oldest first. */
  const samples = shallowRef<{ time: number; in: number; out: number }[]>([])
  /** In the order they turned up, so that rows do not jump. */
  const peers = shallowRef<RecentPeer[]>([])

  const isRecent = ({ goneSince }: RecentPeer) =>
    goneSince === undefined || Date.now() - goneSince < PEER_TTL

  function add({ measuredAt: time, in: rateIn, out: rateOut, peers: present }: Talker) {
    samples.value = [...samples.value, { time, in: rateIn, out: rateOut }].slice(-MAX_SAMPLES)

    const now = new Map(present.map((peer) => [peer.address, peer]))
    const recent = peers.value.filter(isRecent)
    const known = new Set(recent.map(({ address }) => address))
    peers.value = [
      ...recent.map((before): RecentPeer => {
        const peer = now.get(before.address)
        return peer
          ? { ...peer, total: before.total + peer.total }
          : { ...before, rate: 0, goneSince: before.goneSince ?? time }
      }),
      ...present.filter(({ address }) => !known.has(address)),
    ]
  }

  watch(
    () => toValue(host).measuredAt,
    () => add(toValue(host)),
    { immediate: true }
  )
  useIntervalFn(() => {
    if (!peers.value.every(isRecent)) peers.value = peers.value.filter(isRecent)
  }, 1000)

  return { samples, peers }
}
