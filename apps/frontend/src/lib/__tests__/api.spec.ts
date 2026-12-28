import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { failure, isDenied } from '../apiErrors'
import { bus } from '../bus'
import { msg, text } from '@shared/i18n/message'

// The real axios client, with only its transport replaced.
const transport = vi.fn<(config: InternalAxiosRequestConfig) => Reply>()

interface Reply {
  status?: number
  data?: unknown
  headers?: Record<string, string>
}

let api: typeof import('../api')

beforeAll(async () => {
  axios.defaults.adapter = async (config) => {
    const { status = 200, data = {}, headers = {} } = transport(config)
    const response = { status, data, headers, config, statusText: '' }
    if (status >= 400) throw new AxiosError('failed', undefined, config, undefined, response)
    return response
  }
  // Imported afterwards: axios.create() copies the defaults.
  api = await import('../api')
})

beforeEach(() => {
  transport.mockReset()
  transport.mockReturnValue({})
})

const request = () => transport.mock.calls[0]![0]
const body = () => JSON.parse(request().data as string) as unknown

describe('getJson', () => {
  it('fails as refused when the API key lacks the privilege', async () => {
    // As ApiControllerBase answers a key.
    transport.mockReturnValue({ status: 403, data: { status: 403, message: 'Forbidden' } })
    const error = await api.getJson('/core/hasync_status/services').catch((e: unknown) => e)
    expect(isDenied(error)).toBe(true)
    expect(transport).toHaveBeenCalledOnce()
  })

  it('keeps the default timeout, with or without a query', async () => {
    await api.getJson('/core/backup/backups/{host}', { host: 'this' }, { a: 'b' })
    expect(request()).toMatchObject({
      url: '/core/backup/backups/this',
      params: { a: 'b' },
      timeout: 15000,
    })
  })

  it('tells a timeout from a request the browser aborted', async () => {
    await api.getJson('/core/backup/backups/{host}', { host: 'this' })
    expect(request().transitional).toMatchObject({ clarifyTimeoutError: true })
  })

  it('takes a timeout for a slow call', async () => {
    await api.getJson('/core/hasync_status/services', undefined, undefined, { timeout: 60000 })
    expect(request()).toMatchObject({ url: '/core/hasync_status/services', timeout: 60000 })
  })

  it('keeps the default timeout when the options leave it out', async () => {
    await api.getJson('/core/hasync_status/services', undefined, undefined, {})
    expect(request().timeout).toBe(15000)
  })
})

describe('plugin:missing', () => {
  const missing = vi.fn()
  beforeAll(() => bus.on('plugin:missing', missing))
  beforeEach(() => {
    missing.mockReset()
    transport.mockReturnValue({ status: 404 })
  })

  it('is raised by a plugin read that answers 404, which still fails', async () => {
    await expect(api.getJson('/tensense/settings/get')).rejects.toBeInstanceOf(AxiosError)
    expect(missing).toHaveBeenCalledOnce()
  })

  it('is raised by a plugin write that answers 404, which still fails', async () => {
    await expect(api.postJson('/tensense/settings/set', {})).rejects.toBeInstanceOf(AxiosError)
    expect(missing).toHaveBeenCalledOnce()
  })

  it('is not raised by an optional plugin endpoint, whose caller handles the 404', async () => {
    const params = { module: 'trust', controller: 'crl', path: 'x' }
    await expect(
      api.postJson('/tensense/model/validate/{module}/{controller}/{path}', {}, params)
    ).rejects.toBeInstanceOf(AxiosError)
    expect(missing).not.toHaveBeenCalled()
  })

  it('is not raised by a core endpoint that answers 404', async () => {
    await expect(api.getJson('/routes/routes/ecmp_enabled')).rejects.toBeInstanceOf(AxiosError)
    expect(missing).not.toHaveBeenCalled()
  })

  it('is not raised by a plugin endpoint that fails otherwise', async () => {
    transport.mockReturnValue({ status: 500 })
    await expect(api.getJson('/tensense/settings/get')).rejects.toBeInstanceOf(AxiosError)
    expect(missing).not.toHaveBeenCalled()
  })
})

describe('postJson', () => {
  it('has a POST that only reads wait through an outage, and no other', async () => {
    await api.postJson('/diagnostics/firewall/query_states', {})
    await api.postJson('/diagnostics/firewall/flush_states', {})
    expect(transport.mock.calls.map(([{ retry }]) => retry)).toEqual([true, undefined])
  })

  it.each(['/ids/settings/list_rulesets', '/ids/settings/search_installed_rules'] as const)(
    'has the load %s wait through an outage',
    async (path) => {
      await api.postJson(path, {})
      expect(transport.mock.calls[0]![0].retry).toBe(true)
    }
  )
})

describe('postSearch', () => {
  it('asks for every row by naming no row count', async () => {
    const answer = { total: 1, rowCount: 9999, current: 1, rows: [{ Number: '3' }] }
    transport.mockReturnValue({ data: answer })

    expect(await api.postSearch('/syslog/service/stats')).toEqual(answer)
    expect(request()).toMatchObject({ method: 'post', url: '/syslog/service/stats' })
    expect(body()).toEqual({})
  })

  it('sends the search parameters in the body, where upstream reads them', async () => {
    const search = {
      current: 2,
      rowCount: 50,
      searchPhrase: 'vpn',
      sort: { name: 'desc' },
    } as const
    await api.postSearch('/auth/priv/search', search, { timeout: 30000 })
    expect(body()).toEqual(search)
    expect(request()).not.toHaveProperty('params')
    expect(request().timeout).toBe(30000)
  })
})

describe('getFile', () => {
  const path = '/core/backup/download/{host}/{backup}'
  const params = { host: 'this', backup: 'config-1.xml' }

  it('fetches a blob with its content type and disposition', async () => {
    const blob = new Blob(['<opnsense/>'])
    transport.mockReturnValue({
      data: blob,
      headers: {
        'content-type': 'application/octet-stream',
        'content-disposition': 'attachment; filename=a.xml',
      },
    })

    expect(await api.getFile(path, params)).toEqual({
      blob,
      contentType: 'application/octet-stream',
      disposition: 'attachment; filename=a.xml',
    })
    expect(request()).toMatchObject({
      url: '/core/backup/download/this/config-1.xml',
      responseType: 'blob',
      timeout: 15000,
    })
  })

  it('reports missing headers as empty', async () => {
    transport.mockReturnValue({ data: new Blob() })
    expect(await api.getFile(path, params)).toMatchObject({ contentType: '', disposition: '' })
  })

  it('takes a timeout', async () => {
    transport.mockReturnValue({ data: new Blob() })
    await api.getFile(path, params, { timeout: 60000 })
    expect(request().timeout).toBe(60000)
  })

  it("unpacks an error body, so the firewall's message can be shown", async () => {
    transport.mockReturnValue({
      status: 500,
      data: new Blob(['{"errorMessage":"Endpoint not found"}']),
    })
    const error: unknown = await api.getFile(path, params).catch((e: unknown) => e)
    expect(failure(error, msg('errors.apply'))).toEqual([text('Endpoint not found')])
  })

  it('passes on an error whose body is not JSON', async () => {
    // Not a 502: that is an outage, which a read waits through (see apiOutage.spec).
    transport.mockReturnValue({ status: 500, data: new Blob(['<html>Server error</html>']) })
    await expect(api.getFile(path, params)).rejects.toMatchObject({ response: { status: 500 } })
  })
})

// The firewall does not decode the path.
describe('fillPath', () => {
  const fill = (value: string) => api.fillPath('/x/{value}/y', { value })

  it.each(['a.b+c@example.com', 'UkVEQUNURUQtS0VZLTE=', 'a-b_c~d'])(
    'sends %s as it is',
    (value) => {
      expect(fill(value)).toBe(`/x/${value}/y`)
    }
  )

  it.each([
    ['a/b', 'a%2Fb'],
    ['a?b=c', 'a%3Fb=c'],
    ['a#b', 'a%23b'],
    ['a b', 'a%20b'],
    ['a%2Fb', 'a%252Fb'],
    ['a%40b', 'a%2540b'],
    ['a\\b', 'a%5Cb'],
    // Legal in a segment, and the id of the gateway watcher service is ":watcher:".
    [':watcher:', ':watcher:'],
    // Lists, such as the interfaces of the top talkers.
    ['lan,wan', 'lan,wan'],
    ['{value}', '%7Bvalue%7D'],
  ])('keeps %s one segment of the path', (value, sent) => {
    expect(fill(value)).toBe(`/x/${sent}/y`)
  })

  it('reaches the request unchanged', async () => {
    transport.mockReturnValue({})
    await api.postJson('/auth/user/add_api_key/{username}', {}, { username: 'a+b@example.com' })
    expect(transport.mock.lastCall![0].url).toBe('/auth/user/add_api_key/a+b@example.com')
  })
})

describe('toSearchParams', () => {
  it("maps a data table's options to the search body", () => {
    expect(
      api.toSearchParams({
        page: 3,
        itemsPerPage: 50,
        sortBy: [{ key: 'msg', order: 'desc' }],
        search: ' ssh ',
      })
    ).toEqual({ current: 3, rowCount: 50, sort: { msg: 'desc' }, searchPhrase: 'ssh' })
  })

  it('leaves out an empty search, no sort, and the count of "All" (-1)', () => {
    expect(api.toSearchParams({ page: 1, itemsPerPage: -1, sortBy: [], search: '  ' })).toEqual({
      current: 1,
    })
  })
})

describe('parseEvents', () => {
  it('reads the data of each complete event, keeping the rest for the next piece', () => {
    const piece =
      'event: message\ndata: {"total":6}\n\n\nevent: message\ndata: {"total":1}\n\nevent: message\ndata: {"to'
    expect(api.parseEvents(piece)).toEqual({
      events: ['{"total":6}', '{"total":1}'],
      rest: 'event: message\ndata: {"to',
    })
  })

  it('joins the data lines of one event, whatever the line ends', () => {
    expect(api.parseEvents('data: a\r\ndata:b\r\n\r\n: a comment\n\n')).toEqual({
      events: ['a\nb'],
      rest: '',
    })
  })
})
