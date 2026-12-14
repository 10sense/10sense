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
// Set before api.ts creates its client, which copies the defaults.
axios.defaults.adapter = async (config) => {
  sent.push(config)
  const response = { data: {}, status: 200, statusText: 'OK', headers: {}, config }
  if (failWith) {
    throw new AxiosError('failed', undefined, config, null, { ...response, ...failWith })
  }
  return response
}
const { getJson } = await import('../api')

const get = () => getJson('/diagnostics/system/system_information')

beforeEach(() => {
  setActivePinia(createPinia())
  bus.all.clear()
  sessionStorage.setItem('10sense.instance', 'abc')
  sent.length = 0
  failWith = null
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

  it('does not report other errors as a lost instance', async () => {
    const lost = vi.fn()
    bus.on('instance:lost', lost)
    failWith = { status: 502, data: { code: 'firewall_unreachable' } }
    await expect(get()).rejects.toThrow()
    expect(lost).not.toHaveBeenCalled()
  })
})
