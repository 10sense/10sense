import { computed } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getJson, streamEvents } from '@/lib/api'
import AnnouncementsWidget from '../AnnouncementsWidget.vue'
import LiveLogWidget from '../LiveLogWidget.vue'
import NotesWidget from '../NotesWidget.vue'
import PictureWidget from '../PictureWidget.vue'
import { mountWidget } from './mountWidget'

vi.mock('@/lib/api', () => ({
  getJson: vi.fn(),
  postJson: vi.fn(),
  postSearch: vi.fn(),
  streamEvents: vi.fn(),
}))

const answer = (answers: Record<string, unknown>) =>
  vi.mocked(getJson).mockImplementation(async (path: string) => answers[path] ?? {})

/** The stream of the next widget mounted: `send` passes it an event's data. */
function stream() {
  const opened: { send: (data: string) => void; count: number } = { send: () => {}, count: 0 }
  vi.mocked(streamEvents).mockImplementation(async (_path, onData) => {
    opened.send = onData
    opened.count++
    await new Promise(() => {})
  })
  return opened
}

const line = (rnum: number, message: string, severity = 'Notice') =>
  JSON.stringify({
    timestamp: '2026-12-10T21:14:47',
    severity,
    process_name: 'dhclient',
    pid: '67506',
    rnum,
    line: ` ${message}`,
  })

describe('content widgets', () => {
  afterEach(() => {
    vi.mocked(getJson).mockReset()
    vi.mocked(streamEvents).mockReset()
  })

  describe('Live Log', () => {
    it('follows the system log by default, newest line first', async () => {
      const opened = stream()
      const wrapper = await mountWidget(LiveLogWidget)
      expect(streamEvents).toHaveBeenCalledWith(
        '/diagnostics/log/{module}/{scope}/{action}',
        expect.any(Function),
        expect.any(AbortSignal),
        { module: 'core', scope: 'system', action: 'live' },
        {
          offset: '25',
          searchPhrase: '',
          severity: 'Emergency,Alert,Critical,Error,Warning,Notice',
        }
      )
      expect(wrapper.text()).toContain('Loading')

      // Its recent lines, oldest first, then a keepalive and a new line.
      opened.send(line(2, 'Reason RENEW'))
      opened.send(line(1, 'Creating resolv.conf'))
      opened.send('')
      opened.send(line(0, 'New lease', 'Error'))
      await flushPromises()

      expect(wrapper.text()).toContain('System: General · Notice and more severe · last 25 lines')
      const rows = wrapper.findAll('tbody tr')
      expect(rows.map((row) => row.find('.text-mono').text())).toEqual([
        'New lease',
        'Creating resolv.conf',
        'Reason RENEW',
      ])
      expect(rows[0]?.text()).toContain('Error')
      wrapper.unmount()
    })

    it('keeps as many lines as set, and asks for those of its options', async () => {
      const opened = stream()
      const wrapper = await mountWidget(LiveLogWidget, {
        source: 'resolver',
        severity: 'Warning',
        lineCount: '5',
        searchFilter: 'query',
      })
      expect(vi.mocked(streamEvents).mock.calls[0]?.slice(3)).toEqual([
        { module: 'core', scope: 'resolver', action: 'live' },
        { offset: '5', searchPhrase: 'query', severity: 'Emergency,Alert,Critical,Error,Warning' },
      ])
      for (let n = 0; n < 7; n++) opened.send(line(n, `line ${n}`))
      await flushPromises()

      expect(wrapper.findAll('tbody tr')).toHaveLength(5)
      expect(wrapper.text()).toContain('Services: Unbound DNS')
      expect(wrapper.text()).toContain('matching “query”')
      wrapper.unmount()
    })

    it('opens its stream anew, from nothing, when its options change', async () => {
      const opened = stream()
      const wrapper = await mountWidget(LiveLogWidget)
      opened.send(line(1, 'old'))
      await flushPromises()
      expect(wrapper.findAll('tbody tr')).toHaveLength(1)

      await wrapper.setProps({ config: { source: 'firewall' } })
      await flushPromises()

      expect(opened.count).toBe(2)
      expect(vi.mocked(streamEvents).mock.calls[1]?.[3]).toMatchObject({ scope: 'firewall' })
      expect(wrapper.findAll('tbody tr')).toHaveLength(0)
      wrapper.unmount()
    })

    it('says there is nothing to show when the stream ends with no lines', async () => {
      vi.mocked(streamEvents).mockResolvedValue()
      const wrapper = await mountWidget(LiveLogWidget, { source: 'firewall' })
      expect(wrapper.text()).toContain('No matching log lines yet.')
      wrapper.unmount()
    })

    it("links to its log's page, and to none where 10sense has none", async () => {
      stream()
      const tile = { linked: computed(() => true), link: computed(() => undefined) }
      const kea = await mountWidget(LiveLogWidget, { source: 'kea' }, tile)
      expect(kea.find('h2 a').attributes('href')).toBe('/services/kea-dhcpv4/logs')
      kea.unmount()

      const system = await mountWidget(LiveLogWidget, {}, tile)
      expect(system.find('h2 a').exists()).toBe(false)
      system.unmount()
    })
  })

  describe('Announcements', () => {
    it("shows each item's title, date and text; only a web address is a link", async () => {
      answer({
        '/core/dashboard/product_info_feed': {
          items: [
            {
              title: 'Release 26.7',
              description: '<p>Now <b>faster</b>.</p>',
              link: 'https://example.org/26.7',
              pubDate: 'Tue, 01 Dec 2026 10:00:00 +0000',
              guid: 'a',
            },
            {
              title: 'Odd',
              description: 'Text',
              link: 'javascript:alert(1)',
              pubDate: 'someday',
              guid: 'b',
            },
          ],
        },
      })
      const wrapper = await mountWidget(AnnouncementsWidget)

      expect(wrapper.findAll('h3').map((h) => h.text())).toEqual(['Release 26.7', 'Odd'])
      expect(wrapper.text()).toContain('Now faster.')
      expect(wrapper.find('article b').exists()).toBe(false)
      const links = wrapper.findAll('article a')
      expect(links.map((link) => link.attributes('href'))).toEqual(['https://example.org/26.7'])
      expect(wrapper.text()).toContain('someday')
      wrapper.unmount()
    })

    it('says when the feed could not be read', async () => {
      answer({ '/core/dashboard/product_info_feed': { items: [] } })
      const wrapper = await mountWidget(AnnouncementsWidget)
      expect(wrapper.text()).toContain('Unable to contact the information feed.')
      wrapper.unmount()
    })
  })

  describe('Picture', () => {
    it("shows the system's picture", async () => {
      answer({ '/core/dashboard/picture': { result: 'ok', mime: 'image/png', picture: 'iVBO' } })
      const wrapper = await mountWidget(PictureWidget)
      expect(wrapper.findComponent({ name: 'VImg' }).props('src')).toBe(
        'data:image/png;base64,iVBO'
      )
      wrapper.unmount()
    })

    it('links to where a picture is set when there is none', async () => {
      answer({ '/core/dashboard/picture': { result: 'failed' } })
      const wrapper = await mountWidget(PictureWidget)
      const link = wrapper.find('a')
      expect(link.text()).toBe('No picture was supplied for this system.')
      expect(link.attributes('href')).toBe('/settings/general/appearance')
      wrapper.unmount()
    })
  })

  describe('Notes', () => {
    it('shows the note as markdown, with its line breaks', async () => {
      const wrapper = await mountWidget(NotesWidget, {
        note: '**Backup** on Fridays\nsecond line\n\n- one\n- two',
      })
      expect(wrapper.find('strong').text()).toBe('Backup')
      expect(wrapper.find('p br').exists()).toBe(true)
      expect(wrapper.findAll('li').map((li) => li.text())).toEqual(['one', 'two'])
      wrapper.unmount()
    })

    it('drops markup that could run or load', async () => {
      const wrapper = await mountWidget(NotesWidget, {
        note: 'Hi <script>alert(1)</script><img src=x onerror=alert(1)> [x](https://example.org)',
      })
      expect(wrapper.find('script').exists()).toBe(false)
      expect(wrapper.find('img').exists()).toBe(false)
      expect(wrapper.find('a').attributes()).toMatchObject({
        href: 'https://example.org',
        target: '_blank',
        rel: 'noopener noreferrer',
      })
      wrapper.unmount()
    })

    it('shows text in angle brackets, which is no markup of the note', async () => {
      const wrapper = await mountWidget(NotesWidget, {
        note: 'ssh admin@<host> then **run** <backup job>\n\n<div>\nVLAN <id> & `<x>`\n\n<https://example.org>',
      })
      expect(wrapper.text()).toContain('ssh admin@<host> then run <backup job>')
      expect(wrapper.text()).toContain('<div>')
      expect(wrapper.text()).toContain('VLAN <id> & <x>')
      expect(wrapper.find('strong').text()).toBe('run')
      expect(wrapper.find('a').attributes('href')).toBe('https://example.org')
      wrapper.unmount()
    })

    it('says how to write one when there is none', async () => {
      const wrapper = await mountWidget(NotesWidget)
      expect(wrapper.text()).toContain('No note yet.')
      wrapper.unmount()
    })
  })
})
