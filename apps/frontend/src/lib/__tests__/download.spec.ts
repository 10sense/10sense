import { AxiosError, type AxiosResponse } from 'axios'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { msg } from '@shared/i18n/message'
import { rendered } from '@/tests/messages'
import { getFile } from '../api'
import { downloadFailure, downloadFile, saveBase64, saveText } from '../download'

vi.mock('../api', () => ({ getFile: vi.fn() }))

// What the browser was told to save. jsdom implements neither object URLs nor
// downloads, so both are played by these fakes.
let saved: { name: string; blob: Blob }[]
let urls: Map<string, Blob>

function onClick(event: MouseEvent) {
  const link = event.target as HTMLAnchorElement
  event.preventDefault()
  saved.push({ name: link.download, blob: urls.get(link.href)! })
}

beforeEach(() => {
  vi.useFakeTimers()
  saved = []
  urls = new Map()
  let next = 0
  vi.stubGlobal(
    'URL',
    class extends URL {
      static override createObjectURL(blob: Blob) {
        const url = `blob:test/${next++}`
        urls.set(url, blob)
        return url
      }
      static override revokeObjectURL(url: string) {
        urls.delete(url)
      }
    }
  )
  document.addEventListener('click', onClick)
})

afterEach(() => {
  document.removeEventListener('click', onClick)
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const path = '/core/backup/download/{host}'
const params = { host: 'this' }

function answer(body: BlobPart, contentType = 'application/octet-stream', disposition = '') {
  vi.mocked(getFile).mockResolvedValue({ blob: new Blob([body]), contentType, disposition })
}

/** The name a file is saved under, given its Content-Disposition. */
async function nameFor(disposition: string) {
  answer('data', undefined, disposition)
  await downloadFile(path, params, { fallbackName: 'fallback.xml' })
  return saved[0]!.name
}

describe('downloadFile', () => {
  it('saves the bytes of the response under the name it gives', async () => {
    answer('<opnsense/>', undefined, 'attachment; filename=config-fw.example-1.xml')
    await downloadFile(path, params, { fallbackName: 'config.xml', timeout: 60000 })

    expect(getFile).toHaveBeenLastCalledWith(path, params, { timeout: 60000 })
    expect(saved).toHaveLength(1)
    expect(saved[0]!.name).toBe('config-fw.example-1.xml')
    expect(await saved[0]!.blob.text()).toBe('<opnsense/>')
  })

  it('leaves no link in the page and releases the file', async () => {
    answer('<opnsense/>')
    await downloadFile(path, params, { fallbackName: 'config.xml' })

    expect(document.querySelector('a')).toBeNull()
    expect(urls.size).toBe(1)
    vi.runAllTimers()
    expect(urls.size).toBe(0)
  })

  it.each([
    ['a JSON body', '{"errorMessage":"x"}', 'application/json; charset=UTF-8'],
    ['an HTML page', '<!doctype html>', 'text/html; charset=UTF-8'],
    ['an HTML page, in capitals', '<!doctype html>', 'Text/HTML'],
  ])('does not save %s', async (_, body, contentType) => {
    answer(body, contentType, 'attachment; filename=config.xml')
    const error: unknown = await downloadFile(path, params, { fallbackName: 'c.xml' }).catch(
      (e: unknown) => e
    )
    expect(saved).toEqual([])
    expect(rendered(downloadFailure(error, msg('errors.apply')))).toBe(
      'Could not apply the changes. The firewall did not return a valid file.'
    )
  })

  // Upstream's answer for a backup that does not exist.
  it('does not save an empty answer', async () => {
    answer('', 'text/html; charset=UTF-8')
    const error: unknown = await downloadFile(path, params, { fallbackName: 'c.xml' }).catch(
      (e: unknown) => e
    )
    expect(saved).toEqual([])
    expect(rendered(downloadFailure(error, msg('errors.apply')))).toBe(
      'Could not apply the changes. The firewall returned nothing to download.'
    )
  })

  it('passes on a failed request', async () => {
    const forbidden = new AxiosError('failed')
    forbidden.response = { status: 403 } as AxiosResponse
    vi.mocked(getFile).mockRejectedValue(forbidden)

    await expect(downloadFile(path, params, { fallbackName: 'c.xml' })).rejects.toBe(forbidden)
    expect(saved).toEqual([])
    expect(downloadFailure(forbidden, msg('errors.apply'))).toEqual([
      msg('errors.apply'),
      msg('errors.cause.forbidden'),
    ])
  })
})

describe('file name from Content-Disposition', () => {
  it.each([
    ['unquoted', 'attachment; filename=config-1.xml', 'config-1.xml'],
    ['unquoted, then another parameter', 'attachment; filename=a.xml ; size=3', 'a.xml'],
    ['quoted', 'attachment; filename="my config.xml"', 'my config.xml'],
    ['quoted with a semicolon', 'attachment; filename="a;b.xml"', 'a;b.xml'],
    ['quoted with escaped quotes', String.raw`attachment; filename="it\"s.xml"`, 'it_s.xml'],
    ['any case and spacing', 'ATTACHMENT;FileName = "a.xml"', 'a.xml'],
    ['filename*', "attachment; filename*=UTF-8''b%C3%BCro%20%E2%82%AC.xml", 'büro €.xml'],
    ['filename* first', "attachment; filename=b.xml; filename*=utf-8'en'b%C3%BC.xml", 'bü.xml'],
    ['bad filename* encoding', "attachment; filename*=UTF-8''%FF.xml; filename=b.xml", 'b.xml'],
    ['another filename* charset', "attachment; filename*=latin9''%A4.xml; filename=b.xml", 'b.xml'],
    [
      'another value that looks like it',
      'attachment; x="; filename=evil"; filename=a.xml',
      'a.xml',
    ],
  ])('%s', async (_, disposition, name) => {
    expect(await nameFor(disposition)).toBe(name)
  })

  it.each([
    ['attachment; filename=../../etc/passwd', 'passwd'],
    ['attachment; filename="/etc/passwd"', 'passwd'],
    [String.raw`attachment; filename="C:\\temp\\a.xml"`, 'a.xml'],
    [String.raw`attachment; filename=..\..\a.xml`, 'a.xml'],
    ["attachment; filename*=UTF-8''..%2F..%2Fa.xml", 'a.xml'],
    ["attachment; filename*=UTF-8''..%5C..%5Ca.xml", 'a.xml'],
    ['attachment; filename=.bashrc', 'bashrc'],
    ["attachment; filename*=UTF-8''a%00%0D%0Ab.xml", 'ab.xml'],
    ["attachment; filename*=UTF-8''a%E2%80%AElmx.exe", 'almx.exe'],
  ])('keeps no path or hidden characters of %s', async (disposition, name) => {
    expect(await nameFor(disposition)).toBe(name)
  })

  it.each(['', 'attachment', 'inline; size=3', 'attachment; filename=', 'attachment; filename=..'])(
    'falls back to the given name for "%s"',
    async (disposition) => {
      expect(await nameFor(disposition)).toBe('fallback.xml')
    }
  )
})

describe('saveText', () => {
  it('saves text as it is', async () => {
    saveText('-----BEGIN CERTIFICATE-----\nü\n', 'web_crt.pem')
    expect(saved[0]!.name).toBe('web_crt.pem')
    expect(await saved[0]!.blob.text()).toBe('-----BEGIN CERTIFICATE-----\nü\n')
  })

  // Certificate names are free text.
  it('keeps the whole name, with the separators replaced', () => {
    saveText('x', String.raw`CA 10.0.0.0/8 \ "lab": a*b_crt.pem`)
    expect(saved[0]!.name).toBe('CA 10.0.0.0_8 _ _lab__ a_b_crt.pem')
  })

  it.each(['', ' \n'])('refuses empty text (%j)', (payload) => {
    expect(() => saveText(payload, 'web_prv.pem')).toThrow()
    expect(saved).toEqual([])
  })
})

describe('saveBase64', () => {
  it('saves the decoded bytes', async () => {
    saveBase64(btoa('\x30\x82\x00\xff'), 'web_cert.p12')
    expect(saved[0]!.name).toBe('web_cert.p12')
    expect([...new Uint8Array(await saved[0]!.blob.arrayBuffer())]).toEqual([0x30, 0x82, 0, 0xff])
  })

  it.each([
    ['', 'app.download.errors.empty'],
    ['<html>', 'app.download.errors.invalid'],
  ] as const)('refuses "%s"', (payload, key) => {
    let error: unknown
    try {
      saveBase64(payload, 'web_cert.p12')
    } catch (e) {
      error = e
    }
    expect(saved).toEqual([])
    expect(downloadFailure(error, msg('errors.apply'))).toEqual([msg('errors.apply'), msg(key)])
  })

  it('does not repeat the payload in the error', () => {
    expect(() => saveBase64('s3cret!', 'a.p12')).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('s3cret') as string })
    )
  })
})
