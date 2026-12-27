import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useBugReportStore } from '../bugReportStore'

beforeEach(() => setActivePinia(createPinia()))

/** The drawer, open on the first page, with a title. */
function written() {
  const store = useBugReportStore()
  store.open(() => 'first page')
  store.title = 'Broken'
  return store
}

describe('useBugReportStore', () => {
  it('keeps a draft that is closed, with the context of the page it began on', () => {
    const store = written()
    store.close()
    expect(store.isOpen).toBe(false)

    const start = vi.fn(() => 'second page')
    store.open(start)
    expect(store.isOpen).toBe(true)
    expect(start).not.toHaveBeenCalled()
    expect([store.title, store.report]).toEqual(['Broken', 'first page'])
  })

  it('takes the page anew when nothing was written on the last one', () => {
    const store = useBugReportStore()
    store.open(() => 'first page')
    store.close()
    store.open(() => 'second page')
    expect(store.report).toBe('second page')
  })

  it('keeps a draft whose text was all deleted', () => {
    const store = written()
    store.report = ''
    store.close()
    store.open(() => 'second page')
    expect(store.report).toBe('')
  })

  it('starts afresh after it was discarded', () => {
    const store = written()
    store.discard()
    expect(store.isOpen).toBe(false)
    store.open(() => 'second page')
    expect([store.title, store.report]).toEqual(['', 'second page'])
  })

  it('stays open on GitHub, and starts afresh once it is closed', () => {
    const store = written()
    expect(store.isOnGitHub).toBe(false)
    store.markOpened()
    expect(store.isOnGitHub).toBe(true)
    expect([store.isOpen, store.title]).toEqual([true, 'Broken'])

    store.close()
    store.open(() => 'second page')
    expect([store.title, store.report]).toEqual(['', 'second page'])
    expect(store.isOnGitHub).toBe(false)
  })

  it('is a draft again when it is edited after GitHub was opened', () => {
    const store = written()
    store.markOpened()
    store.report += ', and more'
    expect(store.isOnGitHub).toBe(false)
    store.close()
    store.open(() => 'second page')
    expect(store.report).toBe('first page, and more')
  })
})
