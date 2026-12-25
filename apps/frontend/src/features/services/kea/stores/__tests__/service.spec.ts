import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError, type AxiosResponse } from 'axios'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { useKeaServiceStore } from '../service'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  getJson: vi.fn(),
  postJson: vi.fn(),
}))
const post = vi.mocked(postJson)

const refused = (status: number) =>
  new AxiosError('refused', undefined, undefined, undefined, { status } as AxiosResponse)
const paths = () => post.mock.calls.map(([path]) => path)

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
  post.mockReset()
  vi.mocked(getJson).mockReset().mockResolvedValue({ status: 'running' })
})

describe('applying Kea', () => {
  it('has the DHCPv4 subnets collect their options first, and sends no settings', async () => {
    post.mockResolvedValueOnce({ result: 'saved' }).mockResolvedValueOnce({ status: 'ok' })
    const { apply } = useKeaServiceStore()
    apply.mark()
    expect(await apply.apply()).toMatchObject({ ok: true })
    expect(paths()).toEqual(['/kea/dhcpv4/set', '/kea/service/reconfigure'])
    expect(post).toHaveBeenNthCalledWith(1, '/kea/dhcpv4/set', { dhcpv4: {} })
    expect(apply.pending).toBe(false)
  })

  it('stops and says why when the firewall rejects the collected options', async () => {
    post.mockResolvedValueOnce({
      result: 'failed',
      validations: { 'dhcpv4.subnets.subnet4.1.interface': 'Interface is not selected.' },
    })
    const { apply } = useKeaServiceStore()
    apply.mark()
    expect(await apply.apply()).toMatchObject({ ok: false })
    expect(paths()).toEqual(['/kea/dhcpv4/set'])
    expect(JSON.stringify(apply.error)).toContain('Interface is not selected.')
    expect(apply.pending).toBe(true)
  })

  it('goes on without the DHCPv4 privilege', async () => {
    post.mockRejectedValueOnce(refused(403)).mockResolvedValueOnce({ status: 'ok' })
    const { apply } = useKeaServiceStore()
    apply.mark()
    expect(await apply.apply()).toMatchObject({ ok: true })
    expect(paths()).toEqual(['/kea/dhcpv4/set', '/kea/service/reconfigure'])
  })

  it('stops when the request fails otherwise', async () => {
    post.mockRejectedValueOnce(refused(500))
    const { apply } = useKeaServiceStore()
    apply.mark()
    expect(await apply.apply()).toMatchObject({ ok: false })
    expect(paths()).toEqual(['/kea/dhcpv4/set'])
    expect(apply.pending).toBe(true)
  })
})

describe('the reconfigure of a settings form', () => {
  it('collects the options too when records are pending', async () => {
    post.mockResolvedValueOnce({ result: 'saved' }).mockResolvedValueOnce({ status: 'ok' })
    const { apply, reconfigure } = useKeaServiceStore()
    apply.mark()
    await reconfigure()
    expect(paths()).toEqual(['/kea/dhcpv4/set', '/kea/service/reconfigure'])
    expect(apply.pending).toBe(false)
  })

  it('only reconfigures when none are', async () => {
    post.mockResolvedValueOnce({ status: 'ok' })
    await useKeaServiceStore().reconfigure()
    expect(paths()).toEqual(['/kea/service/reconfigure'])
  })
})
