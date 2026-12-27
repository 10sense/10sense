import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { VInfiniteScroll } from 'vuetify/components/VInfiniteScroll'
import OptionSelect from '@/features/app/components/form/OptionSelect.vue'
import { postJson } from '@/lib/api'
import { useLogStore } from '../../../stores/logStore'
import LogViewer from '../LogViewer.vue'

/** `v-intersect` of the end of the entries: jsdom has no layout, so the spec says when it is in view. */
const intersect = vi.hoisted((): { tell: (inView: boolean) => void } => ({ tell: () => {} }))
vi.mock('vuetify/directives', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vuetify/directives')>()),
  Intersect: {
    mounted: (_element: Element, { value }: { value: (inView: boolean) => void }) => {
      intersect.tell = value
    },
  },
}))

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  postJson: vi.fn(),
}))
const post = vi.mocked(postJson)
enableAutoUnmount(afterEach)

let count = 0
beforeEach(() => {
  vi.useFakeTimers()
  count = 20
  post.mockReset()
  post.mockImplementation(async (_path, body) => {
    const { rowCount, searchPhrase } = body as { rowCount: number; searchPhrase: string }
    const rows = Array.from({ length: Math.min(count, rowCount) }, (_, i) => ({
      timestamp: '2026-12-10T21:14:47',
      severity: 'Error',
      process_name: 'kea',
      pid: '1',
      rnum: i + 1,
      line: `line ${count - i}`,
    }))
    return { rows: searchPhrase === 'nothing' ? [] : rows, total_rows: rows.length }
  })
})
afterEach(() => vi.useRealTimers())

async function mountViewer() {
  const wrapper = mount(LogViewer, { props: { service: 'kea' }, attachTo: document.body })
  await vi.advanceTimersByTimeAsync(500)
  return wrapper
}
type Wrapper = Awaited<ReturnType<typeof mountViewer>>

/** The end of the entries comes into view, or leaves it. */
async function end(inView: boolean) {
  intersect.tell(inView)
  await vi.advanceTimersByTimeAsync(100)
}
const arrow = (wrapper: Wrapper) => wrapper.get('.v-fab .v-btn')
const shown = (wrapper: Wrapper) => (arrow(wrapper).element as HTMLElement).style.display !== 'none'
const button = (wrapper: Wrapper, name: string) =>
  wrapper.findAll('button').find((b) => b.text() === name || b.attributes('aria-label') === name)!
const bodies = () => post.mock.calls.map(([, body]) => body)

describe('LogViewer', () => {
  it('shows the oldest entry at the top and the newest at the bottom', async () => {
    const wrapper = await mountViewer()
    const rows = wrapper.findAll('tbody tr[data-entry]')
    expect(rows[0]!.text()).toContain('line 1')
    expect(rows.at(-1)!.text()).toContain('line 20')
    expect(rows[0]!.get('td').attributes('role')).toBe('rowheader')
    expect(wrapper.text()).toContain('Start of the log')
  })

  it('gives rows, and the options of the filter, the look of their severity', async () => {
    const names = [
      'Emergency',
      'Alert',
      'Critical',
      'Error',
      'Warning',
      'Notice',
      'Informational',
      'Debug',
      '',
    ]
    post.mockResolvedValue({
      rows: names.map((name, i) => ({
        timestamp: '2026-12-10T21:14:47',
        severity: name,
        process_name: 'kea',
        pid: '1',
        rnum: i + 1,
        line: `line ${i}`,
      })),
      total_rows: names.length,
    })
    const wrapper = await mountViewer()
    const tints = wrapper
      .findAll('tbody tr[data-entry]')
      .map((row) => row.classes().find((name) => /^(bg|text)-/.test(name)))
    const looks = [
      'bg-log-emergency',
      'bg-log-alert',
      'bg-log-critical',
      'bg-log-error',
      'bg-log-warning',
      'text-medium-emphasis',
      'bg-log-informational',
      undefined,
    ]
    expect(tints.reverse()).toEqual([...looks, undefined])

    await wrapper.get('#log-core-kea-severity').trigger('mousedown')
    await vi.advanceTimersByTimeAsync(500)
    const options = [...document.querySelectorAll('[role="option"]')]
    expect(options.map((option) => option.textContent.trim())).toEqual([
      'All severities',
      ...names.slice(0, -1),
    ])
    const chips = options.slice(1).map((option) => [...option.querySelector('.v-chip')!.classList])
    looks.forEach((look, i) => look && expect(chips[i]).toContain(look))
  })

  it('refreshes every 5 seconds, unless Auto refresh is off', async () => {
    const wrapper = await mountViewer()
    const before = post.mock.calls.length
    await vi.advanceTimersByTimeAsync(5000)
    expect(post).toHaveBeenCalledTimes(before + 1)

    await button(wrapper, 'Refresh options').trigger('click')
    await vi.advanceTimersByTimeAsync(300)
    const toggle = document.querySelector<HTMLInputElement>('[role="dialog"] input')!
    expect(toggle.labels![0]!.textContent).toBe('Auto refresh')
    expect(toggle.checked).toBe(true)
    toggle.click()
    await flushPromises()
    expect(toggle.checked).toBe(false)
    await vi.advanceTimersByTimeAsync(20_000)
    expect(post).toHaveBeenCalledTimes(before + 1)

    await button(wrapper, 'Refresh').trigger('click')
    await flushPromises()
    expect(post).toHaveBeenCalledTimes(before + 2)
  })

  it('counts the new entries out of view, and not those seen', async () => {
    const wrapper = await mountViewer()
    await end(true)
    await end(false)
    expect(shown(wrapper)).toBe(false)

    const scrollTo = vi.spyOn(wrapper.get('.v-table__wrapper').element, 'scrollTop', 'set')
    count += 1
    await vi.advanceTimersByTimeAsync(5000)
    expect(scrollTo).not.toHaveBeenCalled()
    expect(shown(wrapper)).toBe(true)
    expect(arrow(wrapper).text()).toBe('1 new entry. Go to the newest.')
    const status = () => wrapper.get('.d-sr-only[role="status"]').text()
    expect(status()).toBe('1 new entry. Go to the newest.')

    count += 2
    await vi.advanceTimersByTimeAsync(5000)
    expect(arrow(wrapper).text()).toBe('3 new entries. Go to the newest.')
    expect(status()).toBe('1 new entry. Go to the newest.')

    await arrow(wrapper).trigger('click')
    expect(document.activeElement?.classList).toContain('v-table__wrapper')
    await end(true)
    expect(shown(wrapper)).toBe(false)
    await end(false)
    expect(shown(wrapper)).toBe(false)
  })

  it('follows new entries at the bottom, without the arrow', async () => {
    const wrapper = await mountViewer()
    await end(true)
    const scroller = wrapper.get('.v-table__wrapper').element
    vi.spyOn(scroller, 'scrollHeight', 'get').mockReturnValue(1234)
    const scrollTo = vi.spyOn(scroller, 'scrollTop', 'set')
    count += 1
    await vi.advanceTimersByTimeAsync(5100)
    expect(wrapper.text()).toContain('line 21')
    expect(scrollTo).toHaveBeenLastCalledWith(1234)
    // The new row pushes the end out of view until the table has followed.
    await end(false)
    expect(shown(wrapper)).toBe(false)
    expect(wrapper.get('.d-sr-only[role="status"]').text()).toBe('')
  })

  it('starts again by itself when too far behind at the bottom', async () => {
    const wrapper = await mountViewer()
    await end(true)
    count += 2000
    let answer = () => {}
    const respond = post.getMockImplementation()!
    // The two pages of the round, then the load.
    post.mockImplementationOnce(respond).mockImplementationOnce(respond)
    post.mockImplementationOnce(
      (...args) => new Promise((resolve) => (answer = () => resolve(respond(...args))))
    )
    await vi.advanceTimersByTimeAsync(5000)
    expect(shown(wrapper)).toBe(false)
    expect(wrapper.get('.d-sr-only[role="status"]').text()).toBe('')
    answer()
    await vi.advanceTimersByTimeAsync(500)
    expect(wrapper.text()).toContain('line 1921')
    expect(shown(wrapper)).toBe(false)
  })

  it('starts again at the newest entries when it is too far behind', async () => {
    const wrapper = await mountViewer()
    count += 2000
    await vi.advanceTimersByTimeAsync(5000)
    expect(arrow(wrapper).text()).toBe('The log has moved on. Go to the newest entries.')
    await arrow(wrapper).trigger('click')
    await vi.advanceTimersByTimeAsync(500)
    expect(wrapper.text()).toContain('line 1921')
    expect(shown(wrapper)).toBe(false)

    count += 2000
    await vi.advanceTimersByTimeAsync(5000)
    await button(wrapper, 'Refresh').trigger('click')
    await vi.advanceTimersByTimeAsync(500)
    expect(wrapper.text()).toContain('line 3921')
  })

  it('does not ask for older entries before the first answer', async () => {
    post.mockImplementation(() => new Promise(() => {}))
    const wrapper = await mountViewer()
    expect(wrapper.findComponent(VInfiniteScroll).exists()).toBe(false)
    expect(post).toHaveBeenCalledTimes(1)
  })

  it('searches once the typing stops, and at once by severity', async () => {
    const wrapper = await mountViewer()
    const before = post.mock.calls.length
    await wrapper.get('input[type="search"]').setValue('not')
    await vi.advanceTimersByTimeAsync(300)
    await wrapper.get('input[type="search"]').setValue('nothing')
    await vi.advanceTimersByTimeAsync(500)
    expect(bodies().slice(before)).toEqual([{ rowCount: 100, current: 1, searchPhrase: 'nothing' }])
    expect(wrapper.text()).toContain('No entries match the search or the severity.')

    wrapper.getComponent(OptionSelect).vm.$emit('update:modelValue', 'Error')
    await flushPromises()
    expect(bodies().at(-1)).toMatchObject({ searchPhrase: 'nothing', severity: ['Error'] })
  })

  it('keeps the entries when a refresh fails, and says so', async () => {
    const wrapper = await mountViewer()
    post.mockRejectedValueOnce(new Error('no'))
    await vi.advanceTimersByTimeAsync(5000)
    expect(wrapper.get('.v-alert').text()).toContain('Could not refresh the log.')
    expect(wrapper.text()).toContain('line 20')
    await vi.advanceTimersByTimeAsync(5000)
    expect(wrapper.find('.v-alert').exists()).toBe(false)
  })

  it('holds the loader of older entries until another search has loaded', async () => {
    count = 300
    const wrapper = await mountViewer()
    let answer = () => {}
    post.mockImplementationOnce(
      () => new Promise((resolve) => (answer = () => resolve({ rows: [], total_rows: 0 })))
    )
    wrapper.getComponent(OptionSelect).vm.$emit('update:modelValue', 'Error')
    await flushPromises()
    const done = vi.fn()
    wrapper.getComponent(VInfiniteScroll).vm.$emit('load', { side: 'start', done })
    await vi.advanceTimersByTimeAsync(300)
    expect(done).not.toHaveBeenCalled()
    answer()
    await vi.advanceTimersByTimeAsync(300)
    expect(done).toHaveBeenCalledWith('ok')
  })

  it('does not say that nothing matches before it has looked, and says when it stopped', async () => {
    const log = useLogStore().log('system', 'core', 'radvd')
    count = 300
    const wrapper = mount(LogViewer, {
      props: { service: 'system', process: 'radvd' },
      attachTo: document.body,
    })
    await vi.advanceTimersByTimeAsync(500)
    expect(log.rows).toEqual([])
    expect(log.reach).toBe('more')
    expect(wrapper.text()).not.toContain('No entries match')
    log.reach = 'limit'
    await flushPromises()
    expect(wrapper.text()).toContain('Search to find older entries.')
    expect(wrapper.text()).not.toContain('No entries match')
  })

  it('tells the loader whether the older entries came', async () => {
    count = 300
    const wrapper = await mountViewer()
    const scroll = wrapper.getComponent(VInfiniteScroll)
    const done = vi.fn()
    const load = async () => {
      scroll.vm.$emit('load', { side: 'start', done })
      await vi.advanceTimersByTimeAsync(300)
    }
    post.mockRejectedValueOnce(new Error('no'))
    await load()
    expect(done).toHaveBeenLastCalledWith('error')
    await load()
    expect(done).toHaveBeenLastCalledWith('ok')
  })
})
