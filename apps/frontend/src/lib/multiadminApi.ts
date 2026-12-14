import axios from 'axios'
import { z } from 'zod'
import {
  InstanceSchema,
  InstanceStatusSchema,
  type ConnectionTest,
  type Instance,
  type InstanceCreate,
  type InstanceStatus,
  type InstanceUpdate,
} from '@shared/zod/multiadmin/instance.dto'

// The multi-admin backend's own API. Longer timeout than the firewall's:
// adopting means several requests to a firewall that may be slow.
const http = axios.create({ baseURL: '/multiadmin-api', timeout: 90_000 })

const byId = (id: string) => `/instances/${encodeURIComponent(id)}`

export async function listInstances(): Promise<Instance[]> {
  return z.array(InstanceSchema).parse((await http.get<unknown>('/instances')).data)
}

export async function createInstance(body: InstanceCreate): Promise<Instance> {
  return InstanceSchema.parse((await http.post<unknown>('/instances', body)).data)
}

export async function updateInstance(id: string, body: InstanceUpdate): Promise<Instance> {
  return InstanceSchema.parse((await http.patch<unknown>(byId(id), body)).data)
}

export async function deleteInstance(id: string): Promise<void> {
  await http.delete(byId(id))
}

export async function instanceStatus(id: string): Promise<InstanceStatus> {
  return InstanceStatusSchema.parse((await http.get<unknown>(`${byId(id)}/status`)).data)
}

export async function testConnection(body: ConnectionTest): Promise<void> {
  await http.post('/test', body)
}
