import { postJson } from '@/lib/api'
import { JobActionSchema } from '@shared/zod/diagnostics/job.dto'
import { text, type Message } from '@shared/i18n/message'

/** The Diagnostics controllers whose jobs run in the background on the firewall. */
export type JobController = '/diagnostics/ping' | '/diagnostics/packet_capture'

export type JobCommand = 'start' | 'stop' | 'remove'

/**
 * Starts, stops or removes a job. Returns nothing when the firewall did it;
 * otherwise its reason, if it gave one (`[]` if not). Throws when the request
 * fails.
 */
export async function jobCommand(
  controller: JobController,
  command: JobCommand,
  jobid: string
): Promise<Message[] | void> {
  const result = JobActionSchema.parse(
    await postJson(`${controller}/${command}/{jobid}`, {}, { jobid })
  )
  if (result.status !== 'ok') return result.status_msg ? [text(result.status_msg)] : []
}
