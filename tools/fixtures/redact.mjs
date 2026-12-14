import { isIP, isIPv4, isIPv6 } from 'node:net'

const REDACTED = 'REDACTED'

/** Fields whose value is a secret. */
const SECRET_FIELD =
  /passw|passphrase|secret|seed|psk|shared_?key|^prv|private_?key|^key$|api_?keys?$|authorized_?keys|^otp|token|subscription|credential/i
/** Names that match SECRET_FIELD but hold a flag or a choice. */
const NOT_SECRET = /^(private_key_location|scrambled_password)$|_has_subscription$/
/** Fields that name a machine. */
const HOST_FIELD = /^(hostname|host|fqdn|domain|synchronizetoip|pfsyncpeerip)$/i
/** Certificate fields that identify the owner. */
const IDENTITY_FIELD =
  /^(commonname|organization|organizationalunit|city|state|email|altnames_\w+|ocsp_uri|crt|csr)$/
/** Fields that hold dotted numbers or hex ids that are not addresses or secrets. */
const VERSION_FIELD = /version|^(old|new)$/
const ID_FIELD = /^(uuid|#)$/

/** Host names too common to search for in other text. */
const GENERIC = new Set(['opnsense', 'localhost', 'firewall', 'router', 'gateway'])

const PRIVATE_V4 =
  /^(0|10|127|169\.254|172\.(1[6-9]|2\d|3[01])|192\.168|192\.0\.2|198\.51\.100|203\.0\.113|22[4-9]|2[3-5]\d)\./

const isObject = (value) => value !== null && typeof value === 'object'
const isOption = (value) => isObject(value) && 'value' in value && 'selected' in value
const isOptionList = (value) =>
  isObject(value) && Object.values(value).length > 0 && Object.values(value).every(isOption)
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Replaces secrets and whatever identifies the lab by stable placeholders, keeping structure and
 * types. It learns: a value redacted because of its field is redacted wherever it appears later.
 * Redact everything once to learn, then again for the result.
 */
export class Redactor {
  #placeholders = new Map()
  #counters = new Map()
  #secrets = new Set()
  #hosts = new Set()

  constructor({ secrets = [], hosts = [] } = {}) {
    secrets.forEach((secret) => this.#learnSecret(secret))
    hosts.forEach((host) => this.#learnHost(host))
  }

  /** `path` is the operation's path, with its parameter names. */
  redact(body, path) {
    return this.#value(body, '', { path, secret: false })
  }

  /** True when redacted text still holds a known secret or a private key. */
  leaks(text) {
    return (
      [...this.#secrets].some(
        (secret) => text.includes(secret) || text.includes(jsonEscape(secret))
      ) ||
      /PRIVATE KEY-----(?!\s*(\\n|\n)?REDACTED)/.test(
        text.replace(/-----END [A-Z ]*PRIVATE KEY-----/g, '')
      )
    )
  }

  // Short values would turn up in unrelated text.
  #learnSecret(value) {
    if (value.length >= 8 && !GENERIC.has(value.toLowerCase())) this.#secrets.add(value)
  }

  #learnHost(value) {
    if (value.length >= 4 && !GENERIC.has(value.toLowerCase())) this.#hosts.add(value)
  }

  #placeholder(kind, value, make) {
    const id = `${kind}:${value.toLowerCase()}`
    let placeholder = this.#placeholders.get(id)
    if (!placeholder) {
      const n = (this.#counters.get(kind) ?? 0) + 1
      this.#counters.set(kind, n)
      placeholder = make(n)
      this.#placeholders.set(id, placeholder)
    }
    return placeholder
  }

  #host(value) {
    if (isIPv4(value)) return this.#placeholder('peer', value, (n) => `192.0.2.${n}`)
    if (isIPv6(value)) return this.#placeholder('ipv6', value, (n) => `2001:db8::${n}`)
    return this.#placeholder('host', value, (n) => `host-${n}.example.invalid`)
  }

  #value(value, key, context) {
    if (Array.isArray(value)) return value.map((item) => this.#value(item, key, context))
    if (isObject(value)) return this.#object(value, key, context)
    if (typeof value === 'string') return this.#field(value, key, context)
    if (typeof value === 'number' && (context.secret || /^serialnumber$/i.test(key))) return 0
    return value
  }

  #object(object, key, context) {
    const { path } = context
    if (path === 'syslog/service/stats' && 'SourceInstance' in object) {
      object = { ...object, SourceInstance: this.#syslogInstance(object) }
    }
    // An option list is keyed by option, so a secret-looking key there is just an option's name.
    const options = isOptionList(object)
    const entries = Object.entries(object).map(([name, value]) => {
      const secret =
        context.secret ||
        key === 'product_license' ||
        (!options &&
          !isOption(value) &&
          !isOptionList(value) &&
          SECRET_FIELD.test(name) &&
          !NOT_SECRET.test(name)) ||
        (path === 'core/hasync/get' && name === 'username') ||
        (path === 'auth/user/search_api_key' && name === 'id')
      return [this.#text(name, { blobs: false }), this.#value(value, name, { path, secret })]
    })
    return Object.fromEntries(entries)
  }

  #field(value, key, { path, secret }) {
    if (value === '') return value
    if (secret) return this.#secret(value, key, path)
    if (path.startsWith('core/backup/diff/')) return this.#diffLine(value)
    if (path.includes('/raw_dump/')) return key === 'stdout' ? this.#dump(value) : REDACTED
    if (path.startsWith('trust/crl/get_ocsp_info_data/')) return this.#ocspIndex(value)
    if (HOST_FIELD.test(key)) {
      this.#learnHost(value)
      return this.#host(value)
    }
    if (IDENTITY_FIELD.test(key)) return REDACTED
    if (/^serialnumber$/i.test(key)) return '00'
    if (key === 'name' && /^\/([A-Za-z]+)=/.test(value)) return `/CN=${REDACTED}`
    if (path.startsWith('core/hasync_status/')) {
      value = value.replace(/(https?:\/\/)(\[[^\]]+\]|[^\s/:"'<>]+)/gi, (_, scheme, host) => {
        this.#learnHost(host)
        return scheme + this.#host(host)
      })
    }
    return this.#text(value, {
      blobs: !ID_FIELD.test(key),
      addresses: !VERSION_FIELD.test(key),
    })
  }

  #secret(value, key, path) {
    if (path === 'auth/user/search_api_key' && (key === 'key' || key === 'id')) {
      this.#learnSecret(value)
      // `id` is the base64 of `key`, and the row id in the UI: keep them distinct and related.
      const apiKey = key === 'id' ? Buffer.from(value, 'base64').toString('utf8') : value
      const placeholder = this.#placeholder('key', apiKey, (n) => `${REDACTED}-KEY-${n}`)
      return key === 'id' ? Buffer.from(placeholder).toString('base64') : placeholder
    }
    if (key === 'apikeys') {
      // Lines of key|hash|created|description.
      return value
        .split('\n')
        .map((line) => {
          const [apiKey, hash, ...rest] = line.split('|')
          const hidden = [apiKey, hash].filter(Boolean)
          hidden.forEach((part) => this.#learnSecret(part))
          return [...hidden.map(() => REDACTED), ...rest.map((part) => this.#text(part))].join('|')
        })
        .join('\n')
    }
    // Usernames repeat in harmless places.
    if (key !== 'username') this.#learnSecret(value)
    if (value.includes('-----BEGIN ')) return redactPem(value)
    return REDACTED
  }

  #text(value, { blobs = true, addresses = true } = {}) {
    const byLength = (a, b) => b.length - a.length
    for (const secret of [...this.#secrets].sort(byLength)) {
      value = value.replaceAll(secret, REDACTED)
    }
    for (const host of [...this.#hosts].sort(byLength)) {
      const pattern = new RegExp(`(?<![\\w.-])${escapeRegExp(host)}(?![\\w-])`, 'gi')
      value = value.replace(pattern, () => this.#host(host))
    }
    value = redactPem(value)
      .replace(/otpauth:\/\/\S+/g, `otpauth://totp/${REDACTED}`)
      .replace(/\b(ssh-\w+|ecdsa-sha2-\S+|sk-\S+) AAAA.*/g, `$1 ${REDACTED}`)
      .replace(/\$[0-9a-z]{1,8}\$[^\s|"'<]+/g, REDACTED)
      .replace(/\/[a-z0-9]{8}(-[a-z0-9]{4}){3}-[a-z0-9]{12}\//gi, `/${REDACTED}/`)
    if (blobs) {
      value = value
        .replace(/[A-Za-z0-9+/_-]{32,}={0,2}/g, (token) =>
          /[a-z]/.test(token) && /[A-Z]/.test(token) && /\d/.test(token) ? REDACTED : token
        )
        .replace(/\b[0-9a-f]{32,}\b/gi, REDACTED)
        .replace(/\b([0-9a-f]{2}:){7,}[0-9a-f]{2}\b/gi, REDACTED)
    }
    value = value
      .replace(/(?<![\w:-])([0-9a-f]{2}[:-]){5}[0-9a-f]{2}(?![\w:-])/gi, (mac) =>
        this.#placeholder('mac', mac, (n) => `00:00:5e:00:53:${hex(n)}`)
      )
      .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, (address) =>
        isIP(address.split('@')[1])
          ? address
          : this.#placeholder('email', address, (n) => `user${n}@example.invalid`)
      )
      .replace(/(?<![\w:.])[0-9a-f:]{2,39}(?![\w:])/gi, (address) =>
        isIPv6(address) && !/^(::1?|2001:db8:.*)$/i.test(address) ? this.#host(address) : address
      )
    if (addresses) {
      value = value.replace(/(?<![\d.])\d{1,3}(\.\d{1,3}){3}(?![\d.]*\d)/g, (address) =>
        isIPv4(address) && !PRIVATE_V4.test(address)
          ? this.#placeholder('ipv4', address, (n) => `203.0.113.${n}`)
          : address
      )
    }
    return value.replace(
      /(?<![\w.-])([\w-]+\.)+(lan|local|localdomain|internal|intern|home|lab|arpa|test)(?![\w-]|\.\w)/gi,
      (host) => this.#host(host)
    )
  }

  /** Remote destinations and senders in syslog-ng's statistics. */
  #syslogInstance({ SourceName, SourceInstance }) {
    if (typeof SourceInstance !== 'string' || !SourceInstance) return SourceInstance
    const replace = (host) => {
      this.#learnHost(host)
      return this.#host(host)
    }
    if (/^(src\.)?(host|sender)$/.test(SourceName)) return replace(SourceInstance)
    const remote = /^(\w+,)(.+?)(:\d+)?$/.exec(SourceInstance)
    return remote ? `${remote[1]}${replace(remote[2])}${remote[3] ?? ''}` : SourceInstance
  }

  /** `openssl -text` output: keep only lines known to be harmless. */
  #dump(text) {
    const safe =
      /^(Certificate|Certificate Request|Certificate Revocation List.*|Data|Validity|Subject Public Key Info|X509v3 [\w ]+|CRL extensions|CRL entry extensions|Revoked Certificates|No Revoked Certificates|Attributes|Requested Extensions|Modulus|Serial Number|pub|Authority Information Access):?( critical)?$|^(Version|Signature Algorithm|Public Key Algorithm|Not Before|Not After ?|Last Update|Next Update|Revocation Date|RSA Public-Key|Public-Key|Exponent|ASN1 OID|NIST CURVE) ?: ?.*$|^-----|^CA:(TRUE|FALSE).*$|^(Digital Signature|Certificate Sign|Key Encipherment|CRL Sign|TLS Web|Non Repudiation|Superseded|Unspecified|Key Compromise|CA Compromise|Affiliation Changed|Cessation Of Operation|Certificate Hold)\b[\w ,]*$/
    return redactPem(text)
      .split('\n')
      .map((line) => {
        const content = line.trim()
        if (!content || content === REDACTED || safe.test(content)) return line
        const label = /^(\s*[A-Za-z][\w -]*?\s*[:=]\s*)\S/.exec(line)?.[1]
        // `DNS:name` and `CN=name` are values, but their labels say nothing about the lab.
        return `${label ?? /^\s*/.exec(line)[0]}${REDACTED}`
      })
      .join('\n')
  }

  /** Tab-separated: status, expiry, revoked, serial, "unknown", distinguished name. */
  #ocspIndex(text) {
    return text
      .split('\n')
      .map((line) => {
        const fields = line.split('\t')
        if (fields.length !== 6) return line && REDACTED
        fields[3] = '00'
        fields[5] = `/CN=${REDACTED}`
        return fields.join('\t')
      })
      .join('\n')
  }

  /**
   * A line of the HTML-escaped configuration diff. Any element may hold a secret and a multi-line
   * value has no element around it, so only markup and a few harmless values survive.
   */
  #diffLine(escaped) {
    const line = unescapeHtml(escaped)
    if (/^(---|\+\+\+) \/conf\/backup\/config-[\d.]+\.xml(\s[\d:. +-]*)?$/.test(line))
      return escaped
    if (/^@@ [-+\d, ]+ @@$/.test(line) || /^\\ No newline at end of file$/.test(line))
      return escaped
    const [, prefix, indent, content] = /^([+\- ]?)(\s*)(.*)$/s.exec(line)
    return escapeHtml(prefix + indent + redactXml(content))
  }
}

/** As it appears inside a JSON string. */
const jsonEscape = (text) => JSON.stringify(text).slice(1, -1)

const hex = (n) => n.toString(16).padStart(2, '0')

/** Keeps the armour. A block without an end (truncated text) is redacted to the end. */
function redactPem(text) {
  return text.replace(
    /-----BEGIN ([A-Z0-9 ]+)-----[\s\S]*?(-----END \1-----|$(?![\s\S]))/g,
    `-----BEGIN $1-----\n${REDACTED}\n-----END $1-----`
  )
}

function redactXml(content) {
  if (!content) return content
  const match =
    /^<(\/?[\w.:-]+)((?:\s+[\w.:-]+="[^"<>]*")*)\s*(\/?)>(?:([\s\S]*)<\/([\w.:-]+)>)?$/.exec(
      content
    )
  if (!match) return content.startsWith('<?xml ') ? '<?xml version="1.0"?>' : REDACTED
  const [, tag, attributes, selfClosing, text, closing] = match
  if (
    closing !== undefined &&
    (closing !== tag || (/</.test(text) && !text.startsWith('<![CDATA[')))
  )
    return REDACTED
  const safeAttributes = attributes.replace(/([\w.:-]+)="([^"]*)"/g, (_, name, value) => {
    const harmless =
      (name === 'uuid' && /^[0-9a-f-]{36}$/.test(value)) ||
      (name === 'version' && /^[\d.]+$/.test(value))
    return `${name}="${harmless ? value : REDACTED}"`
  })
  const open = `<${tag}${safeAttributes}${selfClosing}>`
  if (closing === undefined) return open
  const harmless =
    !SECRET_FIELD.test(tag) &&
    (/^[01]?$/.test(text) || (tag === 'time' && /^\d{10}(\.\d+)?$/.test(text)))
  return `${open}${harmless ? text : REDACTED}</${closing}>`
}

// PHP htmlspecialchars(ENT_QUOTES | ENT_HTML401).
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }
const UNESCAPES = Object.fromEntries(Object.entries(ESCAPES).map(([k, v]) => [v, k]))
const escapeHtml = (text) => text.replace(/[&<>"']/g, (c) => ESCAPES[c])
const unescapeHtml = (text) => text.replace(/&(amp|lt|gt|quot|#039);/g, (e) => UNESCAPES[e])
