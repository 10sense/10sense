import { shallowReactive } from 'vue'
import { defineStore } from 'pinia'
import DOMPurify from 'dompurify'
import { msg, type Message } from '@shared/i18n/message'
import { FirmwareChangelogSchema } from '@shared/zod/settings/updates/firmwareChangelog.dto'
import { postJson } from '@/lib/api'
import { failure } from '@/lib/apiErrors'

export interface ReleaseNotes {
  loading: boolean
  /** The notes as safe HTML; null while loading, on failure, or when there are none. */
  html: string | null
  error: Message[] | null
  /** The answer came, and it is that the firewall has no notes for the version. */
  hasNone: boolean
}

/**
 * Keeps the markup of the notes (paragraphs, lists, links) and drops anything
 * that could run or load. Upstream shows the HTML as it comes, trusting the
 * signature of the release; here it is cleaned all the same, as the firewall
 * answers for a mirror that may not be upstream's.
 */
function safeHtml(html: string) {
  // An inert template: nothing in it loads or runs.
  const box = document.createElement('template')
  box.innerHTML = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['a', 'b', 'br', 'code', 'em', 'i', 'li', 'ol', 'p', 'pre', 'strong', 'ul'],
    ALLOWED_ATTR: ['href'],
  })
  // Links leave the app, in a new tab, without telling the page where from.
  for (const link of box.content.querySelectorAll('a')) {
    link.setAttribute('target', '_blank')
    link.setAttribute('rel', 'noopener noreferrer')
  }
  return box.innerHTML
}

/**
 * The release notes of firmware versions (`changelog/{version}`), read when
 * first shown and kept. A failed read is tried again the next time.
 */
export const useReleaseNotesStore = defineStore('settings/releaseNotes', () => {
  const byVersion = shallowReactive(new Map<string, ReleaseNotes>())

  async function load(version: string) {
    const held = byVersion.get(version)
    if (!version || (held && (held.loading || !held.error))) return
    byVersion.set(version, { loading: true, html: null, error: null, hasNone: false })
    try {
      const notes = FirmwareChangelogSchema.parse(
        await postJson('/core/firmware/changelog/{version}', {}, { version })
      )
      const html = notes ? safeHtml(notes.html) : null
      byVersion.set(version, { loading: false, html, error: null, hasNone: !html })
    } catch (e) {
      const error = failure(e, msg('settings.updates.status.detail.notes.errors.load'))
      byVersion.set(version, { loading: false, html: null, error, hasNone: false })
    }
  }

  const get = (version: string) => byVersion.get(version)

  return { get, load }
})
