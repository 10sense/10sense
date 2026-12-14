/**
 * Whether the firewall can address a package by this name. It strips what its
 * package names do not hold, `[0-9A-Za-z._-]`, from the name of every package
 * request (upstream's SanitizeFilter `pkgname`): `libc++` would become `libc`,
 * another package. Nothing is asked for such a name; upstream's own pages do not
 * guard this.
 */
export const isAddressablePackageName = (name: string) => /^[0-9A-Za-z._-]+$/.test(name)
