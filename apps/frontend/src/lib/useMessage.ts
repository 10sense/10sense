import { useTranslation } from 'i18next-vue'
import { looseT, renderMessage, type Message } from '@shared/i18n/message'

/**
 * Renders message descriptors held by stores. Reads the reactive `t`, so the
 * text follows a language change.
 */
export function useMessage() {
  const { t } = useTranslation()
  return {
    /** `t` for keys derived from metadata (a resource, a status kind), which the typed `t` can't check. */
    translate: looseT(t),
    render: (message: Message | Message[] | null | undefined) => renderMessage(message, looseT(t)),
  }
}
