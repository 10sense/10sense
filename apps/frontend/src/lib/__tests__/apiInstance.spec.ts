import { beforeEach, describe, expect, it, vi } from 'vitest'
import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { createPinia, setActivePinia } from 'pinia'
import { bus } from '../bus'

const mode = vi.hoisted(() => ({ multi: true }))
vi.mock('../mode', () => ({
  get multiMode() {
    return mode.multi
  },
  pluginMode: false,
}))

const sent: InternalAxiosRequestConfig[] = []
let failWith: { status: number; data: unknown } | null = null
let afterSend: (() => void) | null = null
// Set before api.ts creates its client, which copies the defaults.
axios.defaults.adapter = async (config) => {
  sent.push(config)
  const response = { data: {}, status: 200, statusText: 'OK', headers: {}, config }
  const failure = failWith
  afterSend?.()
  if (failure) {
    throw new AxiosError('failed', undefined, config, null, { ...response, ...failure })
  }
  return response
}
const { getJson } = await import('../api')
const { useInstanceStore } = await import('@/store/instanceStore')

const get = () => getJson('/diagnostics/system/system_information')

beforeEach(() => {
  setActivePinia(createPinia())
  bus.all.clear()
  sessionStorage.setItem('10sense.instance', 'abc')
  sent.length = 0
  failWith = null
  afterSend = null
  mode.multi = true
})

describe('api', () => {
  it('sends X-Instance-Id in multi mode', async () => {
    await get()
    expect(sent[0]?.headers.get('X-Instance-Id')).toBe('abc')
  })

  it('sends no header in single mode', async () => {
    mode.multi = false
    await get()
    expect(sent[0]?.headers.has('X-Instance-Id')).toBe(false)
  })

  it.each(['instance_required', 'instance_not_found', 'instance_disabled'])(
    'reports %s as a lost instance',
    async (code) => {
      const lost = vi.fn()
      bus.on('instance:lost', lost)
      failWith = { status: 409, data: { code } }
      await expect(get()).rejects.toThrow()
      expect(lost).toHaveBeenCalledOnce()
    }
  )

  it('keeps to the firewall a read was for when it is sent again, and checks that one', async () => {
    failWith = { status: 502, data: { code: 'firewall_unreachable' } }
    // The user switches while the read is on its way.
    afterSend = () => {
      useInstanceStore().currentId = 'other'
      failWith = null
    }
    await get()
    expect(sent.map(({ url }) => url)).toEqual([
      '/diagnostics/system/system_information',
      '/diagnostics/system/system_time',
      '/diagnostics/system/system_information',
    ])
    expect(sent.map(({ headers }) => headers.get('X-Instance-Id'))).toEqual(['abc', 'abc', 'abc'])
  })

  it('does not report other errors as a lost instance', async () => {
    const lost = vi.fn()
    bus.on('instance:lost', lost)
    failWith = { status: 400, data: { code: 'invalid_url' } }
    await expect(get()).rejects.toThrow()
    expect(lost).not.toHaveBeenCalled()
  })
})
