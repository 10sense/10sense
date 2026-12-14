/**
 * Reads the file OPNsense offers for download when it creates an API key: a
 * `key=…` line and a `secret=…` line. Returns null for anything else.
 */
export function parseKeyFile(text: string): { key: string; secret: string } | null {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  const values = new Map<string, string>()
  for (const line of lines) {
    const [, name, value] = /^(key|secret)=(\S+)$/.exec(line) ?? []
    if (name && value) values.set(name, value)
  }
  const key = values.get('key')
  const secret = values.get('secret')
  return lines.length === 2 && key && secret ? { key, secret } : null
}
