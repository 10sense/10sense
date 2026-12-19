import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({ getJson: vi.fn(), postJson: vi.fn() }))
vi.mock('@/lib/api', () => api)

import { useConnectionsStore } from '../connections'
import { useKeyPairsStore } from '../keyPairs'
import { useLocalsStore } from '../locals'
import { useManualSpdsStore } from '../manualSpds'
import { usePreSharedKeysStore } from '../preSharedKeys'
import { useIpsecServiceStore } from '../service'

const option = (value: string, selected: number) => ({ value, selected })

describe('IPsec stores', () => {
  beforeEach(() => {
    // The pending flags are kept in localStorage.
    localStorage.clear()
    setActivePinia(createPinia())
    vi.resetAllMocks()
  })

  it('reads a connection’s IKE version, which PHP sends as an array', async () => {
    api.getJson.mockResolvedValue({
      connection: {
        enabled: '1',
        version: [option('IKEv1+IKEv2', 0), option('IKEv1', 0), option('IKEv2', 1)],
        pools: [],
        proposals: { default: option('default', 1), aes: option('aes', 1) },
        remote_addrs: { '': option('', 1) },
        description: 'office',
        uuid: 'c1',
        org_uuid: 'c1',
      },
    })
    const { editor } = useConnectionsStore()
    await editor.open('c1')
    expect(editor.detail?.form).toMatchObject({
      enabled: true,
      version: '2',
      pools: [],
      proposals: ['default', 'aes'],
      remote_addrs: [],
      description: 'office',
    })
    expect(editor.detail?.form).not.toHaveProperty('uuid')
  })

  it('keeps the id of a new connection, so its drawer reopens on it', async () => {
    api.getJson.mockResolvedValueOnce({ connection: { description: '', uuid: 'tmp' } })
    const store = useConnectionsStore()
    await store.editor.open()
    api.postJson.mockResolvedValueOnce({ result: 'saved', uuid: 'c2' })
    api.getJson.mockResolvedValueOnce({ rows: [] })
    expect(await store.editor.save({ ...store.editor.detail!.form, description: 'office' })).toBe(
      true
    )
    expect(api.postJson).toHaveBeenCalledWith(
      '/ipsec/connections/add_connection',
      expect.objectContaining({ connection: expect.objectContaining({ description: 'office' }) })
    )
    expect(store.created).toBe('c2')
    expect(useIpsecServiceStore().apply.pending).toBe(true)
  })

  it('lists the rounds of one connection and adds a new one to it', async () => {
    api.getJson.mockResolvedValueOnce({
      rows: [
        { uuid: 'l1', enabled: '1', description: '', round: '0', auth: 'psk', '%auth': 'PSK' },
      ],
    })
    const locals = useLocalsStore()
    await locals.show('c1')
    expect(api.getJson).toHaveBeenCalledWith('/ipsec/connections/search_local', undefined, {
      connection: 'c1',
    })
    expect(locals.list.rows).toEqual([
      { id: 'l1', enabled: true, description: '', round: '0', auth: 'PSK' },
    ])

    api.getJson.mockResolvedValueOnce({
      local: { enabled: '1', connection: { c1: option('office', 1) }, round: '0' },
    })
    await locals.editor.open()
    expect(api.getJson).toHaveBeenLastCalledWith('/ipsec/connections/get_local', undefined, {
      connection: 'c1',
    })
    expect(locals.editor.detail?.form.connection).toBe('c1')
  })

  it('checks a round with the firewall', async () => {
    api.getJson.mockResolvedValueOnce({ local: { enabled: '1', connection: [], round: '0' } })
    const { editor } = useLocalsStore()
    await editor.open()
    api.postJson.mockResolvedValueOnce({
      result: 'failed',
      validations: { 'local.connection': 'A value is required.' },
    })
    expect(await editor.verify!(editor.detail!.form)).toEqual({
      connection: 'A value is required.',
    })
    expect(api.postJson).toHaveBeenCalledWith(
      '/tensense/model/validate/{module}/{controller}/{path}',
      expect.objectContaining({ local: expect.objectContaining({ round: '0' }) }),
      { module: 'ipsec', controller: 'connections', path: 'locals.local' }
    )
  })

  it('never keeps a key in the pre-shared key and key pair lists', async () => {
    api.getJson.mockResolvedValueOnce({
      rows: [
        {
          uuid: 'p1',
          ident: 'me',
          remote_ident: 'you',
          keyType: 'PSK',
          Key: 'secret',
          description: '',
        },
      ],
    })
    const psks = usePreSharedKeysStore()
    await psks.list.load()
    expect(psks.list.rows).toEqual([
      { id: 'p1', ident: 'me', remoteIdent: 'you', keyType: 'PSK', description: '' },
    ])

    api.getJson.mockResolvedValueOnce({
      rows: [
        {
          uuid: 'k1',
          name: 'site',
          keyType: 'rsa',
          '%keyType': 'RSA',
          publicKey: 'pub',
          privateKey: 'secret',
          keySize: '2048',
          keyFingerprint: 'ab:cd',
        },
      ],
    })
    const pairs = useKeyPairsStore()
    await pairs.list.load()
    expect(pairs.list.rows).toEqual([
      { id: 'k1', name: 'site', keyType: 'RSA', keySize: '2048', keyFingerprint: 'ab:cd' },
    ])
  })

  it('generates a key pair of the type and size chosen', async () => {
    api.getJson.mockResolvedValueOnce({ status: 'ok', pubkey: 'pub', privkey: 'priv' })
    const { keyPair } = useKeyPairsStore()
    const use = vi.fn()
    await keyPair.run(use, 'ecdsa', '384')
    expect(api.getJson).toHaveBeenCalledWith('/ipsec/key_pairs/gen_key_pair/{type}/{size}', {
      type: 'ecdsa',
      size: '384',
    })
    expect(use).toHaveBeenCalledWith(expect.objectContaining({ pubkey: 'pub', privkey: 'priv' }))
  })

  it('lists manual SPD entries; those the firewall made are not editable', async () => {
    api.getJson.mockResolvedValueOnce({
      rows: [
        {
          uuid: '3b4c6a0e-1d2f-4a5b-8c9d-0e1f2a3b4c5d',
          enabled: '1',
          reqid: '',
          connection_child: 'c1-child',
          '%connection_child': 'office - lan',
          source: '10.0.0.0/24',
          destination: '',
          description: 'nat',
          origin: '',
        },
        { uuid: 'vti_1', enabled: '1', reqid: '7', source: '10.9.0.0/24', origin: 'vti' },
      ],
    })
    const { list } = useManualSpdsStore()
    await list.load()
    expect(api.getJson).toHaveBeenCalledWith('/ipsec/manual_spd/search')
    expect(list.rows).toEqual([
      {
        id: '3b4c6a0e-1d2f-4a5b-8c9d-0e1f2a3b4c5d',
        enabled: true,
        generated: false,
        reqid: '',
        child: 'office - lan',
        source: '10.0.0.0/24',
        destination: '',
        description: 'nat',
      },
      {
        id: 'vti_1',
        enabled: true,
        generated: true,
        reqid: '7',
        child: '',
        source: '10.9.0.0/24',
        destination: '',
        description: '',
      },
    ])
  })
})
