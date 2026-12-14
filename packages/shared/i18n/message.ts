import type { ParseKeys } from 'i18next'

export type MessageParams = Record<string, string | number | Date>

/**
 * What stores and the notification bus hold instead of translated text, so the
 * text follows a language change and backend error codes fit the same type.
 * `text` is firewall-supplied and shown verbatim.
 */
export type Message = { key: ParseKeys; params?: MessageParams } | { text: string }

export const msg = (key: ParseKeys, params?: MessageParams): Message =>
  params ? { key, params } : { key }

export const text = (value: string): Message => ({ text: value })

/**
 * i18next's typed `t` rejects dynamic parameter bags, so callers pass it
 * through this shape (see `looseT`).
 */
export type Translate = (key: ParseKeys, params?: MessageParams) => string

/** Adapts a typed i18next `t` to `Translate`. */
export const looseT =
  (t: unknown): Translate =>
  (key, params) =>
    (t as (key: string, options?: object) => string)(key, params)

/**
 * Renders a message with the given translator (the active language is the
 * translator's concern). A list renders as sentences joined by a space: each
 * entry is a complete sentence, so juxtaposing them is safe in any language.
 */
export function renderMessage(
  message: Message | Message[] | null | undefined,
  translate: Translate
): string {
  if (!message) return ''
  if (Array.isArray(message)) return message.map((m) => renderMessage(m, translate)).join(' ')
  return 'text' in message ? message.text : translate(message.key, message.params)
}
