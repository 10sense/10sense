import { describe, expect, it } from 'vitest'
import { isSubjectComplete, onlyMethods, subjectOf, type SubjectRecord } from '../subject'

const record = (over: Partial<SubjectRecord> = {}): SubjectRecord => ({
  commonname: 'Lab CA',
  country: 'NL',
  state: 'Sample',
  city: 'Sample',
  organization: 'Example',
  organizationalunit: '',
  email: '',
  name: '/C=NL/ST=Sample/L=Sample/O=Example/CN=Lab CA',
  ...over,
})

describe('subjectOf', () => {
  it('gives the subject of the certificate', () => {
    expect(subjectOf(record())).toEqual({
      commonname: 'Lab CA',
      country: 'NL',
      state: 'Sample',
      city: 'Sample',
      organization: 'Example',
      organizationalunit: '',
      email: '',
    })
  })

  it('shows no country for a certificate that has none', () => {
    // The model defaults the country to NL; the certificate's own name has no C.
    expect(subjectOf(record({ name: '/CN=Lab CA' })).country).toBe('')
  })

  it('shows no country for a certificate whose country is not in the list', () => {
    // C=UK is not an ISO code: upstream keeps the default NL instead.
    expect(subjectOf(record({ name: '/C=UK/CN=Lab CA' })).country).toBe('')
  })

  it('has nothing to check the country against without a name', () => {
    expect(subjectOf(record({ name: '' })).country).toBe('NL')
  })
})

describe('isSubjectComplete', () => {
  it('holds for the seven fields, each once', () => {
    expect(isSubjectComplete('/C=NL/ST=x/L=y/O=z/OU=u/emailAddress=a@b.c/CN=n')).toBe(true)
  })

  it('does not hold for an attribute the fields cannot write back', () => {
    expect(isSubjectComplete('/DC=org/CN=n')).toBe(false)
    expect(isSubjectComplete('/OU=a/OU=b/CN=n')).toBe(false)
  })
})

describe('onlyMethods', () => {
  const entry = (value: string) => ({ value, selected: 0 as const })

  it('keeps the methods the drawer offers, in its order, with the firewall’s labels', () => {
    const list = { x: entry('Other'), ocsp: entry('OCSP'), internal: entry('Internal') }
    expect(Object.entries(onlyMethods(list, ['internal', 'existing', 'ocsp']))).toEqual([
      ['internal', entry('Internal')],
      ['ocsp', entry('OCSP')],
    ])
  })

  it('has none for an answer without the list', () => {
    expect(onlyMethods(undefined, ['internal'])).toEqual({})
  })
})
