import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Source } from '@/features/app/stores/reconfigureStore'

const source = (): Source => ({
  id: 'apply:twice',
  applied: 'routing.routes.apply.applied',
  run: async () => ({ status: 'ok' }),
})
const page = (declared: Source) => ({
  titleKey: 'routing.routes.title',
  sources: [declared],
  tabs: [{ to: '/somewhere' }],
})

/** The registry over two sections, each with one page of the given source. */
async function registryOf(one: Source, other: Source) {
  vi.resetModules()
  vi.doMock('@/features/routing/pages', () => ({ routingPages: { one: page(one) } }))
  vi.doMock('@/features/vpn/pages', () => ({ vpnPages: { other: page(other) } }))
  return import('../registry')
}

afterEach(() => {
  vi.doUnmock('@/features/routing/pages')
  vi.doUnmock('@/features/vpn/pages')
  vi.resetModules()
})

describe('the registry of the sources', () => {
  it('has a source once, with every page that declares it', async () => {
    const shared = source()
    const { sources } = await registryOf(shared, shared)
    expect(sources['apply:twice']).toEqual({ source: shared, pages: ['routing/one', 'vpn/other'] })
  })

  it('refuses two sources with the same id', async () => {
    await expect(registryOf(source(), source())).rejects.toThrow(
      'vpn/other: another source is apply:twice too'
    )
  })
})
