import { shallowReactive } from 'vue'
import { defineStore } from 'pinia'
import { msg, type Message } from '@shared/i18n/message'
import { FirmwareChangelogSchema } from '@shared/zod/settings/updates/firmwareChangelog.dto'
import { postJson } from '@/lib/api'
import { failure } from '@/lib/apiErrors'
import { safeHtml } from '@/lib/safeHtml'

export interface ReleaseNotes {
  loading: boolean
  /** The notes as safe HTML; null while loading, on failure, or when there are none. */
  html: string | null
  error: Message[] | null
  /** The answer came, and it is that the firewall has no notes for the version. */
  hasNone: boolean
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
      // Upstream shows the notes as they come, trusting the release's
      // signature; they are cleaned all the same, as the firewall answers for
      // a mirror that may not be upstream's.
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
