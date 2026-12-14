import { msg, type Message } from '@shared/i18n/message'
import {
  getFile,
  postFile,
  type FileResponse,
  type GetPath,
  type PathParams,
  type PostPath,
  type RequestOptions,
} from './api'
import { failure } from './apiErrors'

// Saving files. Every function throws instead of saving something that is not
// the file; `downloadFailure` turns what they throw into a message.

type Problem = 'empty' | 'invalid'

class DownloadError extends Error {
  constructor(readonly problem: Problem) {
    super(`Download is ${problem}`)
  }
}

/**
 * Message for anything thrown while downloading: `what` is the operation's own
 * sentence ("Could not download the backup."), followed by the cause.
 */
export function downloadFailure(error: unknown, what: Message): Message[] {
  return error instanceof DownloadError
    ? [what, msg(`app.download.errors.${error.problem}`)]
    : failure(error, what)
}

export interface DownloadOptions extends RequestOptions {
  /** Name of the file if the response gives none. */
  fallbackName: string
}

/** Downloads and saves a file from an endpoint that answers with the file itself. */
export async function downloadFile(
  path: GetPath,
  params: PathParams | undefined,
  { fallbackName, ...options }: DownloadOptions
): Promise<void> {
  saveResponse(await getFile(path, params, options), fallbackName)
}

/**
 * `downloadFile` for an endpoint that takes a POST, and that answers with JSON
 * when there is no file: that answer is returned, and nothing is saved.
 */
export async function postDownload(
  path: PostPath,
  body: unknown,
  { fallbackName, ...options }: DownloadOptions
): Promise<unknown> {
  const response = await postFile(path, body, options)
  if (/^application\/json\b/i.test(response.contentType)) {
    try {
      return JSON.parse(await response.blob.text()) as unknown
    } catch {
      throw new DownloadError('invalid')
    }
  }
  saveResponse(response, fallbackName)
  return undefined
}

function saveResponse({ blob, contentType, disposition }: FileResponse, fallbackName: string) {
  if (blob.size === 0) throw new DownloadError('empty')
  // The firewall reports some errors, and a lost session, with status 200.
  if (/^(application\/json|text\/html)\b/i.test(contentType)) throw new DownloadError('invalid')
  save(blob, dispositionName(disposition) || fallbackName)
}

/** Saves text already in hand, such as a certificate in a JSON response. */
export function saveText(text: string, name: string): void {
  if (!text.trim()) throw new DownloadError('empty')
  saveBytes(text, name)
}

/** Saves a base64 payload already in hand, such as a PKCS #12 archive. */
export function saveBase64(base64: string, name: string): void {
  if (!base64) throw new DownloadError('empty')
  saveBytes(decodeBase64(base64), name)
}

function decodeBase64(base64: string) {
  try {
    return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
  } catch {
    // Not rethrown as is: the payload can hold a private key.
    throw new DownloadError('invalid')
  }
}

function saveBytes(data: BlobPart, name: string) {
  // A generic type, so that no browser opens the file or changes its extension.
  save(new Blob([data], { type: 'application/octet-stream' }), name)
}

/** How long the browser gets to read a file before it is released. */
const RELEASE_AFTER = 10_000

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = safeName(name)
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), RELEASE_AFTER)
}

/** Drops invisible characters and leading dots, and replaces what file systems reject. */
function safeName(name: string): string {
  return name
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/^[\s.]+|[\s.]+$/g, '')
}

/** The file name in a Content-Disposition header, without any path; '' if there is none. */
function dispositionName(disposition: string): string {
  const values = new Map<string, string>()
  // `; name=value` or `; name="value"`, where a quoted value may hold `;` and `\"`.
  const parameters = /;\s*([\w-]+\*?)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|([^;]*))/g
  for (const [, name = '', quoted, token = ''] of disposition.matchAll(parameters)) {
    values.set(name.toLowerCase(), quoted?.replace(/\\(.)/g, '$1') ?? token.trim())
  }
  const name = decodeExtended(values.get('filename*')) ?? values.get('filename') ?? ''
  return safeName(name.replace(/^.*[/\\]/s, ''))
}

/** Decodes an RFC 8187 value such as `UTF-8''b%C3%BCro.xml`. */
function decodeExtended(value = ''): string | undefined {
  const encoded = /^utf-8'[^']*'(.+)$/i.exec(value)?.[1]
  if (!encoded) return undefined
  try {
    return decodeURIComponent(encoded)
  } catch {
    return undefined
  }
}
