/** What `service/statistics` answers for two pipes, the first with three queues. */
export const statistics = {
  status: 'ok',
  items: [
    {
      type: 'pipe',
      id: '10000',
      description: 'Download',
      uuid: 'p-1',
      bw: '10.000 Mbit/s',
      delay: '0',
      flows: [],
      rules: [],
    },
    {
      type: 'queue',
      id: '10000.1',
      description: 'Voice',
      weight: '50',
      queue_params: 'q 50 sl. 0 flows (1 buckets) sched 10000 weight 50',
      flows: [
        {
          Prot: 'udp',
          Source: '10.0.0.2/5060',
          Destination: '192.0.2.4/5060',
          pkt: 3,
          bytes: 300,
          drop_pkt: 0,
          drop_bytes: 0,
        },
      ],
      rules: [{ description: 'VoIP', pkts: 300, bytes: 30000, accessed_epoch: 1700000100 }],
    },
    {
      type: 'queue',
      id: '10000.2',
      description: 'Bulk',
      weight: '10',
      queue_params: 'q 10',
      flows: [],
      rules: [{ description: 'Downloads', pkts: 100, bytes: 90000, accessed_epoch: 1700000200 }],
    },
    { type: 'queue', id: '10000.3', description: 'Idle', weight: '5', flows: [], rules: [] },
    {
      type: 'pipe',
      id: '10001',
      description: 'Upload',
      bw: '1.000 Mbit/s',
      delay: '20',
      flows: [],
      rules: [],
    },
  ],
}
