import { describe, expect, it } from 'vitest'
import { i18next } from '@shared/i18n'
import { fitsGitHub, issueUrl, reportText, type BugContext } from '../bugReport'

const context: BugContext = {
  app: '0.22.0',
  opnsense: '26.7.7',
  page: '/firewall/rules/:id',
  build: 'plugin',
  browser: 'Mozilla/5.0 (X11)',
  window: '1440 × 900',
  theme: 'dark',
  language: 'en',
}
const text = (changes: Partial<BugContext> = {}) =>
  reportText({ ...context, ...changes }, i18next.t.bind(i18next))

describe('reportText', () => {
  it('has headings to fill in, then the context', () => {
    expect(text().split('\n')).toEqual([
      '### What happened?',
      '',
      '',
      '### Steps to reproduce',
      '1. ',
      '',
      '### What did you expect?',
      '',
      '',
      '### Context',
      '- 10sense: 0.22.0',
      '- OPNsense: 26.7.7',
      '- Page: /firewall/rules/:id',
      '- Build: plugin',
      '- Browser: Mozilla/5.0 (X11)',
      '- Window: 1440 × 900',
      '- Theme: dark',
      '- Language: en',
    ])
  })

  it('leaves out what is not known', () => {
    expect(text({ opnsense: '' })).not.toContain('OPNsense')
  })
})

describe('issueUrl', () => {
  it('fills in the bug report form, whatever the text has in it', () => {
    const report = 'Line 1\nA & B = "C" #4 + 5% <b>\nÄrger 防火墙'
    const url = new URL(issueUrl(' Rules & more #1 ', report))
    expect(url.origin + url.pathname).toBe('https://github.com/10sense/10sense/issues/new')
    expect(url.hash).toBe('')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      template: 'bug_report.yml',
      title: 'Rules & more #1',
      report,
    })
  })
})

describe('fitsGitHub', () => {
  /** As GitHub sends a user who has to sign in. */
  const signIn = (url: string) =>
    `https://github.com/login?return_to=${encodeURIComponent(url)}`.length

  it('takes a link whose sign-in URL has 6,000 characters, and no longer one', () => {
    const room = 6000 - signIn(issueUrl('T', ''))
    const longest = issueUrl('T', 'a'.repeat(room))
    expect(signIn(longest)).toBe(6000)
    expect(fitsGitHub(longest)).toBe(true)
    expect(fitsGitHub(issueUrl('T', 'a'.repeat(room + 1)))).toBe(false)
  })

  it('counts what encoding adds', () => {
    expect(fitsGitHub(issueUrl('T', 'a'.repeat(1000)))).toBe(true)
    expect(fitsGitHub(issueUrl('T', '防'.repeat(1000)))).toBe(false)
  })
})
