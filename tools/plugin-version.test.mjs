import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readMakefileVersion, setMakefileVersion } from './plugin-version.mjs'

const MAKEFILE = 'PLUGIN_NAME=\t\t10sense\nPLUGIN_VERSION=\t\t0.16\nPLUGIN_COMMENT=\t\tx\n'

test('reads the version', () => {
  assert.equal(readMakefileVersion(MAKEFILE), '0.16')
})

test('replaces only the version, keeping alignment', () => {
  assert.equal(
    setMakefileVersion(MAKEFILE, '0.17.0'),
    'PLUGIN_NAME=\t\t10sense\nPLUGIN_VERSION=\t\t0.17.0\nPLUGIN_COMMENT=\t\tx\n'
  )
})

test('rejects prerelease versions', () => {
  assert.throws(() => setMakefileVersion(MAKEFILE, '0.17.0-rc.1'))
})

test('fails without a PLUGIN_VERSION line', () => {
  assert.throws(() => setMakefileVersion('PLUGIN_NAME=x\n', '1.0.0'))
})
