import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import CopyableLabel from '../CopyableLabel.vue'

const copyText = vi.hoisted(() =>
  vi.fn(async () => ({ copied: true, message: { key: 'app.clipboard.copied' } }))
)
vi.mock('@/lib/clipboard', () => ({ copyText }))

describe('CopyableLabel', () => {
  it('copies the text of its slot', async () => {
    const wrapper = mount(CopyableLabel, { slots: { default: ' 192.0.2.1 ' } })
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(copyText).toHaveBeenLastCalledWith('192.0.2.1')
  })

  it('copies its content instead, when it has one', async () => {
    const wrapper = mount(CopyableLabel, {
      props: { content: '1797017727' },
      slots: { default: '5 minutes ago' },
    })
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(copyText).toHaveBeenLastCalledWith('1797017727')
  })
})
