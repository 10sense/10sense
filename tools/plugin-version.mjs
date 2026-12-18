// Keeps PLUGIN_VERSION in os-10sense/Makefile equal to the version Changesets
// manages in os-10sense/package.json.
//
//   node tools/plugin-version.mjs          write the Makefile
//   node tools/plugin-version.mjs --check  fail if they differ
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const LINE = /^(PLUGIN_VERSION=\s*)(\S+)/m

export function readMakefileVersion(makefile) {
  const m = LINE.exec(makefile)
  if (!m) throw new Error('PLUGIN_VERSION not found in Makefile')
  return m[2]
}

export function setMakefileVersion(makefile, version) {
  // pkg only accepts a plain dotted number, so refuse prerelease/build tags.
  if (!/^[0-9]+(\.[0-9]+)*$/.test(version)) {
    throw new Error(`'${version}' is not a valid pkg version (plain dotted number only)`)
  }
  readMakefileVersion(makefile)
  return makefile.replace(LINE, `$1${version}`)
}

function main() {
  const root = new URL('../os-10sense/', import.meta.url)
  const pkgPath = new URL('package.json', root)
  const makePath = new URL('Makefile', root)
  const version = JSON.parse(readFileSync(pkgPath, 'utf8')).version
  const makefile = readFileSync(makePath, 'utf8')
  const next = setMakefileVersion(makefile, version)

  if (process.argv.includes('--check')) {
    if (next !== makefile) {
      console.error(
        `PLUGIN_VERSION ${readMakefileVersion(makefile)} in os-10sense/Makefile differs from ` +
          `os-10sense/package.json ${version}. Run: node tools/plugin-version.mjs`
      )
      process.exit(1)
    }
    console.log(`PLUGIN_VERSION matches package.json: ${version}`)
    return
  }
  writeFileSync(makePath, next)
  console.log(`PLUGIN_VERSION=${version}`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main()
