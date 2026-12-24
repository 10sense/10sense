import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { getJson, postJson } from '@/lib/api'
import { useIpsecServiceStore } from '../ipsec/stores/service'
import { useOpenvpnServiceStore } from '../openvpn/stores/service'
import { useWireguardServiceStore } from '../wireguard/stores/service'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn(), RECONFIGURE_TIMEOUT: 120_000 }))

beforeEach(() => {
  // The pending flags are kept in localStorage.
  localStorage.clear()
  setActivePinia(createPinia())
  vi.mocked(getJson).mockReset()
  vi.mocked(postJson).mockReset()
})

describe('the VPN service stores', () => {
  it('reads OpenVPN’s { result } answer as the apply’s status', async () => {
    const { apply } = useOpenvpnServiceStore()
    apply.mark()
    vi.mocked(postJson).mockResolvedValueOnce({ result: 'failed' })
    await apply.apply()
    expect(postJson).toHaveBeenCalledWith('/openvpn/service/reconfigure', {}, undefined, {
      timeout: 120_000,
    })
    expect(apply.pending).toBe(true)
    expect(apply.error).toBeTruthy()

    vi.mocked(postJson).mockResolvedValueOnce({ result: 'ok' })
    await apply.apply()
    expect(apply.pending).toBe(false)
    expect(apply.error).toBeNull()
  })

  it('applies IPsec on its { status } answer', async () => {
    const { apply } = useIpsecServiceStore()
    apply.mark()
    vi.mocked(postJson).mockResolvedValueOnce({ status: 'ok' })
    await apply.apply()
    expect(apply.pending).toBe(false)
  })

  it('switches WireGuard on and waits for an apply', async () => {
    const { enabled, apply } = useWireguardServiceStore()
    vi.mocked(getJson).mockResolvedValueOnce({ general: { enabled: '0' } })
    await enabled.state.load()
    expect(enabled.state.data).toBe(false)

    vi.mocked(postJson).mockResolvedValueOnce({ result: 'saved' })
    expect(await enabled.change.run(true)).toBe(true)
    expect(postJson).toHaveBeenCalledWith('/wireguard/general/set', {
      general: { enabled: '1' },
    })
    expect(enabled.state.data).toBe(true)
    expect(apply.pending).toBe(true)
  })

  it('keeps the IPsec switch when the toggle is refused', async () => {
    const { enabled, apply } = useIpsecServiceStore()
    vi.mocked(getJson).mockResolvedValueOnce({ enabled: true })
    await enabled.state.load()

    vi.mocked(postJson).mockResolvedValueOnce({ status: 'failed' })
    expect(await enabled.change.run(false)).toBe(false)
    expect(postJson).toHaveBeenCalledWith(
      '/ipsec/connections/toggle/{enabled}',
      {},
      {
        enabled: '0',
      }
    )
    expect(enabled.state.data).toBe(true)
    expect(apply.pending).toBe(false)
  })
})
