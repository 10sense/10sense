import { beforeEach, describe, expect, it } from 'vitest'
import { bus, once } from '../bus'

beforeEach(() => bus.all.clear())

describe('once', () => {
  it('resolves with the next event, and then stops listening', async () => {
    const next = once('api:unreachable')
    bus.emit('api:unreachable', { cause: 'timeout' })
    await expect(next).resolves.toEqual({ cause: 'timeout' })
    expect(bus.all.get('api:unreachable') ?? []).toHaveLength(0)
  })
})
