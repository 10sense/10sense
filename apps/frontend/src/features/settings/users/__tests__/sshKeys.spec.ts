import { describe, expect, it } from 'vitest'
import { isListed, parseSshKey, readSshKeys } from '../sshKeys'

// The fingerprints are those of `ssh-keygen -lf -E md5`, without its `MD5:`.
const ed25519 =
  'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIK53jGCdYSYeSkH0x9itotWggzS/Z2eRvo5Z76vz55vs alice@laptop'
const rsa =
  'ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAABAQCbcUcpxEpEUBuyULjzutFaUHTQo1mQZbkBl6VMFmU5fNFlsUycqL06uZzT6DhiAcD/rTwINSvuqwfUsW/DNuf7m4RtzzzsxTmkPkZUbdPEeZuMe6fWYoi9qxwUm+Av2BJtkgF2yQ7aKosXJFL665GKMHSR2EiERtRpjYIzq+SXNsc4bUfJCJfcjH/yDTOmuQy3kqb5ZnLjAxSYg+Wc4VyKGA2zrhAv8JZwuyGGLnO3GJZOIJF7N1PmQWAf+IdPgOxr5fEaqq6N22B/7EoQbZD55dkOPwT7R7XfksPA21tnHKnTnSso1dr5mdRrcvFhFLomSCrNwIFGKu2LStDwje1b bob@desk'

describe('parseSshKey', () => {
  it('reads type, comment and fingerprint', () => {
    expect(parseSshKey(ed25519)).toMatchObject({
      type: 'ssh-ed25519',
      comment: 'alice@laptop',
      fingerprint: '98:f8:6b:aa:f1:79:7e:9e:4c:d3:df:36:67:62:3c:dc',
    })
    expect(parseSshKey(rsa)).toMatchObject({
      type: 'ssh-rsa',
      comment: 'bob@desk',
      fingerprint: '14:b5:c8:5f:4e:e1:64:58:0a:11:f0:08:43:f2:4e:1b',
    })
  })

  it('reads a key with options before it and without a comment', () => {
    const bare = ed25519.replace(' alice@laptop', '')
    expect(parseSshKey(`no-pty,command="ls -l" ${bare}`)).toMatchObject({
      comment: '',
      fingerprint: '98:f8:6b:aa:f1:79:7e:9e:4c:d3:df:36:67:62:3c:dc',
    })
  })

  it('refuses what is no key', () => {
    for (const line of [
      '',
      'hello',
      `# ${ed25519}`,
      'ssh-ed25519 AAAA',
      'ssh-ed25519 not*base64',
      ed25519.replace('ssh-ed25519', 'ssh-rsa'),
    ]) {
      expect(parseSshKey(line)).toBeUndefined()
    }
  })
})

describe('readSshKeys', () => {
  it('keeps every line, and lists all but blanks and comments', () => {
    const lines = readSshKeys(`# mine\r\n${ed25519}\n\nbroken`)
    expect(lines.map((line) => line.text)).toEqual(['# mine', ed25519, '', 'broken'])
    expect(lines.filter(isListed).map((line) => line.text)).toEqual([ed25519, 'broken'])
    expect(readSshKeys('')).toEqual([])
  })
})
