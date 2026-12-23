import { afterEach, describe, expect, it, vi } from 'vitest'
import { rendered } from '@/tests/messages'
import { copyImage, copyText } from '../clipboard'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function stubClipboard(writeText: (value: string) => Promise<void>) {
  vi.stubGlobal('navigator', { clipboard: { writeText } })
}

describe('copyImage', () => {
  class FakeItem {
    constructor(readonly items: Record<string, Blob>) {}
  }

  it('puts the PNG on the clipboard and says so', async () => {
    const write = vi.fn<(items: FakeItem[]) => Promise<void>>().mockResolvedValue()
    vi.stubGlobal('navigator', { clipboard: { write } })
    vi.stubGlobal('ClipboardItem', FakeItem)

    const { copied, message } = await copyImage(btoa('\x89PNG'))
    expect(copied).toBe(true)
    expect(rendered(message)).toBe('Copied to the clipboard.')
    const blob = write.mock.calls[0]![0][0]!.items['image/png']!
    expect(blob.type).toBe('image/png')
    expect([...new Uint8Array(await blob.arrayBuffer())]).toEqual([0x89, 0x50, 0x4e, 0x47])
  })

  it('says so when the browser refuses, or cannot copy images', async () => {
    // Without a ClipboardItem, as in an old browser.
    vi.stubGlobal('navigator', { clipboard: {} })
    const { copied, message } = await copyImage(btoa('x'))
    expect(copied).toBe(false)
    expect(rendered(message)).toBe(
      'Could not copy the image to the clipboard. Download it instead.'
    )
  })

  it('explains that there is no clipboard on plain http', async () => {
    vi.stubGlobal('navigator', {})
    expect(rendered((await copyImage(btoa('x'))).message)).toBe(
      'The browser allows copying only over HTTPS. Download the image instead.'
    )
  })
})

describe('copyText', () => {
  it('puts the text on the clipboard and says so', async () => {
    let clipboard = ''
    stubClipboard(async (value) => void (clipboard = value))

    const { copied, message } = await copyText('s3cret\n')
    expect(clipboard).toBe('s3cret\n')
    expect(copied).toBe(true)
    expect(rendered(message)).toBe('Copied to the clipboard.')
  })

  it('says so when the browser refuses', async () => {
    stubClipboard(() => Promise.reject(new DOMException('denied', 'NotAllowedError')))

    const { copied, message } = await copyText('s3cret')
    expect(copied).toBe(false)
    expect(rendered(message)).toBe(
      'Could not copy to the clipboard. Select the text and copy it yourself.'
    )
  })

  it('explains that there is no clipboard on plain http', async () => {
    vi.stubGlobal('navigator', {})

    const { copied, message } = await copyText('s3cret')
    expect(copied).toBe(false)
    expect(rendered(message)).toBe(
      'The browser allows copying only over HTTPS. Select the text and copy it yourself.'
    )
  })

  it('never reveals the text in its result or the console', async () => {
    const methods = ['log', 'info', 'warn', 'error', 'debug'] as const
    const spies = methods.map((method) => vi.spyOn(console, method))
    stubClipboard((value) => Promise.reject(new Error(`cannot copy ${value}`)))

    expect(JSON.stringify(await copyText('s3cret'))).not.toContain('s3cret')
    for (const spy of spies) expect(spy).not.toHaveBeenCalled()
  })
})
