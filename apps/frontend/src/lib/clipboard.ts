import { msg, type Message } from '@shared/i18n/message'

export interface CopyResult {
  copied: boolean
  /** The outcome, for the caller to announce in a live region. */
  message: Message
}

/** Copies text to the clipboard. Never throws. */
export async function copyText(value: string): Promise<CopyResult> {
  // Browsers leave the clipboard out of pages served over plain http.
  const clipboard = navigator.clipboard as Clipboard | undefined
  if (!clipboard) return { copied: false, message: msg('app.clipboard.unavailable') }
  try {
    await clipboard.writeText(value)
    return { copied: true, message: msg('app.clipboard.copied') }
  } catch {
    // The error is dropped: the text can be a secret, so nothing about it is logged.
    return { copied: false, message: msg('app.clipboard.failed') }
  }
}

/** Copies a PNG image, given as base64, to the clipboard. Never throws. */
export async function copyImage(base64: string): Promise<CopyResult> {
  const clipboard = navigator.clipboard as Clipboard | undefined
  if (!clipboard) return { copied: false, message: msg('app.clipboard.unavailable_image') }
  try {
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
    const type = 'image/png'
    await clipboard.write([new ClipboardItem({ [type]: new Blob([bytes], { type }) })])
    return { copied: true, message: msg('app.clipboard.copied') }
  } catch {
    // Dropped, as for text: the image can hold a secret.
    return { copied: false, message: msg('app.clipboard.failed_image') }
  }
}
