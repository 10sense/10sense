import { useTranslation } from 'i18next-vue'
import type { Option } from '@shared/zod/common.dto'
import { usePacketCaptureStore, type CaptureJob } from './stores/packetCapture'

/**
 * A job's settings in words: its interfaces by the labels the form gives them
 * (`vtnet0 [LAN]`), and its filter as tcpdump gets it (capture.py), e.g.
 * "IPv4 only · not TCP · 10.0.0.1 · port 53". Values the form has no label
 * for show as they are.
 */
export function useCaptureText() {
  const { t } = useTranslation()
  const store = usePacketCaptureStore()

  const label = (key: string, value: string) =>
    (store.choices.data?.[key] ?? []).find((o: Option) => o.value === value)?.label ?? value
  const negated = (not: boolean, value: string) =>
    not ? t('interfaces.packet_capture.filter.not', { value }) : value

  const interfaces = (job: CaptureJob) =>
    job.interfaces.map((device) => label('settings.interface', device))

  function filter(job: CaptureJob): string {
    const parts: string[] = []
    if (job.fam && job.fam !== 'any') parts.push(label('settings.fam', job.fam))
    if (job.protocol && job.protocol !== 'any')
      parts.push(negated(job.protocolNot, label('settings.protocol', job.protocol)))
    if (job.host) parts.push(job.host)
    if (job.port)
      parts.push(
        negated(job.portNot, t('interfaces.packet_capture.filter.port', { port: job.port }))
      )
    return parts.length > 0 ? parts.join(' · ') : t('interfaces.packet_capture.filter.all')
  }

  /** The job's name: its description, else its interfaces. */
  const name = (job: CaptureJob) => job.description || interfaces(job).join(', ')

  return { interfaces, filter, name }
}
