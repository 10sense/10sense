import { computed } from 'vue'
import { defineStore } from 'pinia'
import { postJson, postSearch } from '@/lib/api'
import { downloadFailure, downloadFile } from '@/lib/download'
import { actionSlice, listSlice } from '@/store/slices'
import { msg } from '@shared/i18n/message'
import { SaveResultSchema } from '@shared/zod/common.dto'
import {
  TemplateSaveResultSchema,
  TemplateSearchSchema,
} from '@shared/zod/services/captiveportal.dto'
import { useCaptivePortalServiceStore } from './service'
import { useCaptivePortalZonesStore } from './zones'

export interface Template {
  id: string
  name: string
  /** What downloads it. */
  fileid: string
}

export interface TemplateUpload {
  /** Without it, a new template; or the one of that name, which upstream replaces. */
  id?: string
  name: string
  /** A zip file; without it, only the name changes. */
  file?: Blob
}

/** A file's bytes as base64, as upstream's upload reads them. */
async function base64Of(file: Blob): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  let binary = ''
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  }
  return btoa(binary)
}

/**
 * Login page templates (TemplateController): zip files of a login page, of
 * which upstream keeps only what differs from its default template. Zones
 * pick them up when the portal applies.
 */
export const useCaptivePortalTemplatesStore = defineStore(
  'services/captive-portal/templates',
  () => {
    const service = useCaptivePortalServiceStore()
    const zones = useCaptivePortalZonesStore()

    const list = listSlice<Template>({
      loadFailed: msg('services.captive_portal.templates.errors.load'),
      async fetch() {
        const { rows } = TemplateSearchSchema.parse(
          await postSearch('/captiveportal/template/search_templates')
        )
        return rows.map((row) => ({ id: row.uuid, name: row.name, fileid: row.fileid }))
      },
    })

    /**
     * The zones that use each template, by its uuid. null while the zones are
     * not known, also after a failed load: a template in use must not read as unused.
     */
    const usedBy = computed(() => {
      if (!zones.list.loaded || zones.list.error) return null
      const map = new Map<string, string[]>()
      for (const zone of zones.list.rows) {
        if (zone.template)
          map.set(zone.template, [...(map.get(zone.template) ?? []), zone.description])
      }
      return map
    })

    /** Saves a template; the firewall names what it refused (`error`), verbatim. */
    const save = actionSlice<[upload: TemplateUpload]>({
      apply: service.apply,
      failed: ({ name }) => msg('services.captive_portal.templates.errors.save', { name }),
      done: ({ name }) => msg('services.captive_portal.templates.notify.saved', { name }),
      async run({ id, name, file }) {
        const content = file ? await base64Of(file) : ''
        const result = TemplateSaveResultSchema.parse(
          await postJson('/captiveportal/template/save_template', {
            name,
            content,
            ...(id ? { uuid: id } : {}),
          })
        )
        if (result.error !== undefined) return [{ text: result.error }]
        await list.load()
      },
    })

    /** Upstream refuses to remove a template a zone uses (safe delete). */
    const removal = actionSlice<[id: string, name: string]>({
      failed: (_, name) => msg('services.captive_portal.templates.errors.remove', { name }),
      done: (_, name) => msg('services.captive_portal.templates.notify.removed', { name }),
      async run(uuid) {
        const response = await postJson('/captiveportal/template/del_template/{uuid}', {}, { uuid })
        if (SaveResultSchema.parse(response).result !== 'deleted') return []
        await list.load()
      },
    })

    /** Downloads a template, or without `fileid` upstream's default one, to start from. */
    const download = actionSlice<[fileid?: string]>({
      failed: msg('services.captive_portal.templates.errors.download'),
      failure: downloadFailure,
      async run(fileid) {
        await (fileid
          ? downloadFile(
              '/captiveportal/template/get_template/{fileid}',
              { fileid },
              {
                fallbackName: `template_${fileid}.zip`,
              }
            )
          : downloadFile('/captiveportal/template/get_template', undefined, {
              fallbackName: 'template_default.zip',
            }))
      },
    })

    const isLoaded = computed(() => list.loaded)

    return { list, usedBy, save, removal, download, isLoaded }
  }
)
