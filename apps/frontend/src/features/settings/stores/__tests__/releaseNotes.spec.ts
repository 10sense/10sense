import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { postJson } from '@/lib/api'
import { rendered } from '@/tests/messages'
import { useReleaseNotesStore } from '../updates/releaseNotes'

vi.mock('@/lib/api', () => ({ getJson: vi.fn(), postJson: vi.fn() }))

const answer = { status: 'ok', version: '26.7.11', date: 'December 08, 2026', html: '<p>Hi</p>' }

beforeEach(() => {
  setActivePinia(createPinia())
  vi.mocked(postJson).mockReset().mockResolvedValue(answer)
})

describe('release notes store', () => {
  it('reads the notes of a version once, and keeps them', async () => {
    const store = useReleaseNotesStore()
    await store.load('26.7.11')
    await store.load('26.7.11')
    expect(postJson).toHaveBeenCalledExactlyOnceWith(
      '/core/firmware/changelog/{version}',
      {},
      { version: '26.7.11' }
    )
    expect(store.get('26.7.11')).toEqual({
      loading: false,
      html: '<p>Hi</p>',
      error: null,
      hasNone: false,
    })
  })

  it('keeps only text, lists and links, which open in a new tab', async () => {
    vi.mocked(postJson).mockResolvedValue({
      ...answer,
      html: '<p style="x">a<a href="https://e.org" target="_self">1</a></p><script>x()</script><iframe src="y"></iframe><a href="javascript:z()">2</a>',
    })
    const store = useReleaseNotesStore()
    await store.load('26.7.11')
    expect(store.get('26.7.11')?.html).toBe(
      '<p>a<a href="https://e.org" target="_blank" rel="noopener noreferrer">1</a></p><a target="_blank" rel="noopener noreferrer">2</a>'
    )
  })

  it('says when the firewall has no notes', async () => {
    vi.mocked(postJson).mockResolvedValue({ status: 'failure' })
    const store = useReleaseNotesStore()
    await store.load('26.7.11p1')
    expect(store.get('26.7.11p1')?.hasNone).toBe(true)
  })

  it('keeps a failure, and reads again on the next try', async () => {
    vi.mocked(postJson).mockRejectedValueOnce(new Error('offline'))
    const store = useReleaseNotesStore()
    await store.load('26.7.11')
    expect(rendered(store.get('26.7.11')?.error)).toContain('Could not load the release notes.')
    await store.load('26.7.11')
    expect(store.get('26.7.11')?.html).toBe('<p>Hi</p>')
  })
})
