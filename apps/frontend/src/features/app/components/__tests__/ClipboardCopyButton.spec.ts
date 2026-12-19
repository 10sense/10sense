import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { msg } from '@shared/i18n/message'
import { copyText } from '@/lib/clipboard'
import ClipboardCopyButton from '../ClipboardCopyButton.vue'

vi.mock('@/lib/clipboard', () => ({ copyText: vi.fn() }))

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('ClipboardCopyButton', () => {
  it.each([
    [true, msg('app.clipboard.copied'), 'Copied to the clipboard.'],
    [false, msg('app.clipboard.failed'), 'Could not copy'],
  ])('shows and announces the result for a while (copied: %s)', async (copied, message, said) => {
    vi.mocked(copyText).mockResolvedValue({ copied, message })
    const wrapper = mount(ClipboardCopyButton, { props: { content: 'abc', label: 'Copy key' } })
    await wrapper.get('button[aria-label="Copy key"]').trigger('click')
    await flushPromises()
    expect(copyText).toHaveBeenLastCalledWith('abc')
    expect(wrapper.find('.copied-badge').classes()).toContain(copied ? 'bg-success' : 'bg-error')
    expect(wrapper.get('[role=status]').text()).toContain(said)
    await vi.advanceTimersByTimeAsync(2000)
    expect(wrapper.find('.copied-badge').exists()).toBe(false)
    expect(wrapper.get('[role=status]').text()).toBe('')
  })

  it('is a text button, named by its text, when it has a slot', async () => {
    vi.mocked(copyText).mockResolvedValue({ copied: true, message: msg('app.clipboard.copied') })
    const wrapper = mount(ClipboardCopyButton, {
      props: { content: '52.37403, 4.88969' },
      slots: { default: 'Copy location' },
    })
    const button = wrapper.get('button')
    expect(button.text()).toContain('Copy location')
    expect(button.attributes('aria-label')).toBeUndefined()
    await button.trigger('click')
    await flushPromises()
    expect(copyText).toHaveBeenLastCalledWith('52.37403, 4.88969')
  })
})
