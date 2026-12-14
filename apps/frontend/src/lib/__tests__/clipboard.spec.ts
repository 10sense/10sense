import { afterEach, describe, expect, it, vi } from 'vitest'
import { rendered } from '@/tests/messages'
import { copyText } from '../clipboard'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function stubClipboard(writeText: (value: string) => Promise<void>) {
  vi.stubGlobal('navigator', { clipboard: { writeText } })
}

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
