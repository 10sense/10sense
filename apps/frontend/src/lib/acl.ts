/**
 * An ACL pattern of the firewall as a regular expression over a URL's path, as
 * OPNsense\Core\ACL::urlMatch() reads it: `*` is the only wildcard, and one that
 * follows a `/`, `&` or `?` at the end also matches the URL without them.
 */
export function urlMask(pattern: string): RegExp {
  const source = pattern
    .replaceAll('.', '\\.')
    .replaceAll('*', '.*')
    .replaceAll('?', '\\?')
    .replace(/([/&?])\.\*$/, '($1.*)?')
  try {
    return new RegExp(`^/${source}$`)
  } catch {
    // Such as `page.php?*`: not valid on the firewall either, where it matches nothing.
    return /(?!)/
  }
}
