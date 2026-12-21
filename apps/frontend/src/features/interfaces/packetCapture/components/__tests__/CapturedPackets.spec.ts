import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import CapturedPackets from '../CapturedPackets.vue'

enableAutoUnmount(afterEach)

const packets = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    timestamp: '2026-12-21T14:00:00.000001',
    src: '',
    dst: '',
    raw: `packet ${index}`,
  }))

describe('CapturedPackets', () => {
  it('says when the firewall sent only the first packets of an interface', () => {
    // capture.py stops once it has more than 500.
    const wrapper = mount(CapturedPackets, {
      props: {
        groups: [
          { device: 'vtnet0', name: 'LAN', packets: packets(501) },
          { device: 'vtnet1', name: 'WAN', packets: packets(3) },
        ],
      },
    })
    const [lan, wan] = wrapper.findAll('section')
    expect(lan!.text()).toContain('Only the first 500 packets show here.')
    expect(wan!.text()).not.toContain('Only the first 500 packets show here.')
    expect(wan!.text()).toContain('WAN (vtnet1)')
  })
})
