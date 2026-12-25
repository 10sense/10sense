import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError, type AxiosResponse } from 'axios'
import type { ParseKeys } from 'i18next'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { msg } from '@shared/i18n/message'
import { useKeaServiceStore } from '../service'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  getJson: vi.fn(),
  postJson: vi.fn(),
}))
const post = vi.mocked(postJson)

const refused = (status: number) =>
  new AxiosError('refused', undefined, undefined, undefined, { status } as AxiosResponse)
const change = (key: ParseKeys) => ({ severity: 'success' as const, message: msg(key) })
const subnet4 = change('services.kea.dhcpv4.subnets.notify.saved')
const subnet6 = change('services.kea.dhcpv6.subnets.notify.saved')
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
    apply.mark(subnet4)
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
    apply.mark(subnet4)
    expect(await apply.apply()).toMatchObject({ ok: false })
    expect(paths()).toEqual(['/kea/dhcpv4/set'])
    expect(JSON.stringify(apply.error)).toContain('Interface is not selected.')
    expect(apply.pending).toBe(true)
  })

  it('leaves DHCPv4 alone when only DHCPv6 changed', async () => {
    post.mockResolvedValueOnce({ status: 'ok' })
    const { apply } = useKeaServiceStore()
    apply.mark(subnet6)
    expect(await apply.apply()).toMatchObject({ ok: true })
    expect(paths()).toEqual(['/kea/service/reconfigure'])
  })

  it('collects when both changed', async () => {
    post.mockResolvedValueOnce({ result: 'saved' }).mockResolvedValueOnce({ status: 'ok' })
    const { apply } = useKeaServiceStore()
    apply.mark(subnet4)
    apply.mark(subnet6)
    expect(await apply.apply()).toMatchObject({ ok: true })
    expect(paths()).toEqual(['/kea/dhcpv4/set', '/kea/service/reconfigure'])
  })

  it('stops when the request fails', async () => {
    post.mockRejectedValueOnce(refused(500))
    const { apply } = useKeaServiceStore()
    apply.mark(subnet4)
    expect(await apply.apply()).toMatchObject({ ok: false })
    expect(paths()).toEqual(['/kea/dhcpv4/set'])
    expect(apply.pending).toBe(true)
  })
})

describe('the reconfigure of a settings form', () => {
  it('collects the options too when a DHCPv4 change is pending', async () => {
    post.mockResolvedValueOnce({ result: 'saved' }).mockResolvedValueOnce({ status: 'ok' })
    const { apply, reconfigure } = useKeaServiceStore()
    apply.mark(subnet4)
    await reconfigure()
    expect(paths()).toEqual(['/kea/dhcpv4/set', '/kea/service/reconfigure'])
    expect(apply.pending).toBe(false)
  })

  it('only reconfigures when none is', async () => {
    post.mockResolvedValueOnce({ status: 'ok' })
    await useKeaServiceStore().reconfigure()
    expect(paths()).toEqual(['/kea/service/reconfigure'])
  })
})
