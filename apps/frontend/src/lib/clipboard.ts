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
