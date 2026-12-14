import { describe, expect, it } from 'vitest'
import { isSameOriginRequest } from '@shared/devProxyOrigin'

const host = 'fw-dev.local:5173'

describe('isSameOriginRequest', () => {
  it('trusts Sec-Fetch-Site when present', () => {
    expect(isSameOriginRequest({ host, 'sec-fetch-site': 'same-origin' })).toBe(true)
    expect(isSameOriginRequest({ host, 'sec-fetch-site': 'none' })).toBe(true)
    expect(isSameOriginRequest({ host, 'sec-fetch-site': 'cross-site' })).toBe(false)
    expect(isSameOriginRequest({ host, 'sec-fetch-site': 'same-site' })).toBe(false)
    // A present header wins over a matching Origin.
    expect(
      isSameOriginRequest({ host, 'sec-fetch-site': 'cross-site', origin: `http://${host}` })
    ).toBe(false)
  })

  it('without Sec-Fetch-Site, requires Origin to match Host', () => {
    expect(isSameOriginRequest({ host, origin: `http://${host}` })).toBe(true)
    expect(isSameOriginRequest({ host, origin: 'http://FW-DEV.local:5173' })).toBe(true)
    expect(isSameOriginRequest({ host, origin: 'http://evil.example' })).toBe(false)
    expect(isSameOriginRequest({ host, origin: 'http://fw-dev.local:9999' })).toBe(false)
    expect(isSameOriginRequest({ host, origin: 'null' })).toBe(false)
    expect(isSameOriginRequest({ host, origin: 'not a url' })).toBe(false)
  })

  it('falls back to Referer only when there is no Origin', () => {
    expect(isSameOriginRequest({ host, referer: `http://${host}/login` })).toBe(true)
    expect(isSameOriginRequest({ host, referer: 'http://evil.example/' })).toBe(false)
    expect(
      isSameOriginRequest({ host, origin: 'http://evil.example', referer: `http://${host}/` })
    ).toBe(false)
  })

  it('refuses when nothing identifies the source', () => {
    expect(isSameOriginRequest({ host })).toBe(false)
    expect(isSameOriginRequest({ origin: 'http://fw-dev.local:5173' })).toBe(false)
  })
})
