# os-10sense

Proof of concept: an OPNsense plugin that serves, as JSON, what core only offers as legacy PHP pages: system settings, restoring a configuration and the crash reporter. It adds to core and changes nothing in it.

It also carries the 10sense frontend, and installing it makes the firewall's own web server serve it instead of the legacy GUI (see [Serving the GUI](#serving-the-gui)). To go back, run `configctl 10sense gui disable` over SSH or on the console.

The settings tree mirrors the 10sense GUI: `/settings/<page>/<tab>` and its field names.

## API

| Request | Answer |
| --- | --- |
| `GET /api/tensense/settings/get` | `{"settings": {<page>: {<tab>: {<field>: value}}}}` |
| `POST /api/tensense/settings/set` with `{"settings": …}`, any part of the tree | `{"result": "saved"}` or `{"result": "failed", "validations": {"settings.<page>.<tab>.<field>": "…"}}` |
| `POST /api/tensense/settings/reconfigure` | `{"status": "ok"}` or `{"status": "failed", "command": "…"}` |

| Page | Tabs | Legacy source |
| --- | --- | --- |
| `general` | `identity`, `network`, `appearance` | `system_general.php` |
| `management` | `web`, `ssh`, `console` | `system_advanced_admin.php` |
| `hardware` | `performance`, `storage` | `system_advanced_misc.php` |
| `authentication` | `policy` | `system_advanced_admin.php` |
| `backup` | `backups` (only `count`) | `diag_backup.php` |

Values follow the core API: strings, `"0"`/`"1"` for checkboxes, `{key: {value, selected}}` when a choice is read and comma separated keys when it is written.

```json
{ "settings": { "general": { "identity": { "hostname": "gate", "timezone": "Europe/Budapest" } } } }
```

- `set` is all or nothing: one rejected field saves nothing. Unchanged values are ignored, so a form can post everything it shows.
- `set` only saves. `reconfigure` runs what the changed fields need, the same configd commands as the legacy pages. A web GUI restart runs last.

## Download

`POST /api/tensense/backup/download` with `{"download": {"rrd": "0", "password": ""}}` answers with the configuration file (`application/octet-stream`, named in `Content-Disposition`), or with `{"result": "failed", "message": "…"}`.

`rrd: "1"` includes the graph data (`scripts/OPNsense/Tensense/export_rrd.php`, run through configd). A password encrypts the file as the legacy page does. A read only user may download.

The file holds every secret of the firewall. Unlike core's `/api/core/backup/download`, which needs *Diagnostics: Configuration History*, this needs the privilege of the legacy page.

## Restore

| Request | Answer |
| --- | --- |
| `GET /api/tensense/backup/areas` | `{"areas": {key: {value, selected}}}` |
| `POST /api/tensense/backup/restore` with `{"restore": {…}}` | `{"result": "saved", "finished", "interface_mismatch", "rebooting"}` or `{"result": "failed", "validations": {"restore.<field>": "…"}}` |

| Field | Value | Default |
| --- | --- | --- |
| `content` | The text of the configuration file | required |
| `password` | For an encrypted file | none |
| `areas` | Comma separated keys from `areas`; empty restores everything | empty |
| `reboot` | `"0"`/`"1"` | `"1"` |
| `keep_console` | Keep the current console settings (when restoring everything) | `"1"` |
| `flush_history` | Clear the local configuration history | `"1"` when restoring everything |

There is no reboot when interfaces are missing (`interface_mismatch`), or when the step after saving failed (`finished` is `"0"`). That step (migrations, graph data, the interface check) is `scripts/OPNsense/Tensense/finish_restore.php`, run through configd.

## Crash reporter

| Request | Answer |
| --- | --- |
| `GET /api/tensense/crash_reporter/get` | `{"detected", "can_submit", "email", "report": [{"title", "content"}]}` |
| `POST /api/tensense/crash_reporter/submit` with `{"crash_report": {"email", "description"}}` | `{"result": "saved"}`, or `"failed"` with `validations` or a `message` |
| `POST /api/tensense/crash_reporter/dismiss` | `{"result": "saved"}` |

`submit` sends the report to crash.opnsense.org and deletes it. A development deployment cannot send.

## Wireless status

What `status_wireless.php` shows, for every configured wireless device, with or without an interface on it. The devices themselves are core's (`/api/interfaces/wireless_settings/*`, OPNsense 26.7.4 and later).

| Request | Answer |
| --- | --- |
| `GET /api/tensense/wireless/devices` | `{"devices": [{"device", "mode", "interface", "label"}]}` |
| `GET /api/tensense/wireless/status/<device>` | `{"present", "networks": [{"ssid", "bssid", "channel", "rate", "signal", "noise", "interval", "caps"}], "stations": [{"address", "aid", "channel", "rate", "signal", "idle", "caps", "flags"}]}` |
| `POST /api/tensense/wireless/rescan/<device>` | `{"result": "ok"}` once the scan has ended, or `"failed"`, also while the device is down |

- `present` is false while a device is saved but not applied.
- `stations` is empty for a client that is not connected.
- Values are ifconfig's, as text: rates in Mbit/s, a network's signal and noise in dBm, a station's signal in dB above the noise, idle time in seconds. A hidden network has an empty `ssid`; one that cannot be printed is in hex.
- A device that is not in the configuration is answered with `{"result": "failed"}`, before anything runs.

## Session

`GET /api/tensense/session/get` answers `{"username": "…", "hostname": "…", "csrf": "…", "password_change_required": "0"|"1", "access": ["ui/ids/*", …]}` for the signed-in GUI user, for the frontend to use the GUI session instead of an API key. `csrf` is what POST, PUT and DELETE requests of that session need in the `X-CSRFToken` header; core has no endpoint that returns it.

`access` holds the URL patterns of the user's privileges, from core's `ACL.xml` files: `["*"]` with *All pages*. A group limited to source networks counts only when the request comes from one of them. The frontend hides the pages it cannot open with them (each section's `access.ts` says what its pages need); the firewall still checks every request.

- Every signed-in user gets it, whatever their privileges, also during a forced password change. It checks only that the session has a user and has not expired (the rule of core's `ControllerRoot::doAuth()`), and refreshes its last access as core does. It needs no privilege and is not in `ACL.xml`.
- Without a session it answers 401, with an API key (`Authorization` header) 400, and to anything but GET 405. The answer is `Cache-Control: no-store` and has no CORS headers.
- It creates the token when the session has none, together with the key the legacy pages keep next to it (`www/csrf.inc` replaces both when one is missing).
- Like every session answer of core's API, the JSON is HTML-escaped (`&lt;`, `&amp;`).

## Password

`POST /api/tensense/account/password` with `{"account": {"current", "password", "confirm"}}` changes the signed-in user's own password, as `system_usermanager_passwordmg.php` does. It answers `{"result": "saved"}`, or `"failed"` with `validations` (`account.<field>`) or a `message`.

- It takes a GUI session with the `X-CSRFToken` header, not an API key.
- It needs the privilege of the legacy page (*Lobby: Password*), which every user has while a password change is forced. It needs no privilege of the plugin.
- Users with *Deny config write* and users who are not local are refused.
- Success and a wrong current password go to the audit log.

## Record checks

`POST /api/tensense/model/validate/<module>/<controller>/<path>[/<uuid>]` checks a record as core's `set_*` (with `uuid`) or `add_*` (without) would, and saves nothing. The body is the one that endpoint takes:

```json
POST /api/tensense/model/validate/firewall/filter/rules.rule/72b9d37f-6c1e-4c2e-8002-3e9a06f48239
{ "rule": { "protocol": "ICMP", "destination_port": "443" } }

{ "result": "failed", "validations": { "rule.destination_port": "Destination ports are only valid for tcp or udp type rules." } }
```

- It runs the target controller's own model and `validate()`, so the answer is the firewall's: the model XML's rules and constraints, the field classes, option lists from the configuration and the model's `performValidation()`. Checks a controller action makes itself still only show when saving.
- `path` is the model path of the records (`rules.rule`, `subnets.subnet4`, `acls.acl`). Fields left out of the body keep their stored values.
- It needs *System: Record checks API (10sense)* and access to the target controller (`/api/<module>/<controller>/set`). It answers 404 for a controller that is not a model controller and `{"result": "failed"}` for a path that is not a list of records.
- Proof of concept: tried on 26.7.11p1 from the command line, over HTTP and in the 10sense record drawers (Unbound access lists, Kea DHCPv4 subnets).

## Access control

The URL needs the plugin's privilege, *System: Settings API (10sense)*. Each field also needs the core privilege of the legacy page that edits it:

| Fields | Core privilege |
| --- | --- |
| `general`, except `deployment` | System: General Setup |
| `management`, `authentication`, `general.identity.deployment` | System: Advanced: Admin Access Page |
| `hardware` | System: Advanced: Miscellaneous |
| `backup`, and `/api/tensense/backup/*` | System: Configuration: Backups |
| `/api/tensense/crash_reporter/*` | System: Crash Reporter |
| `/api/tensense/wireless/*` | Status: Wireless |

`get` leaves out what the user may not access. *All pages* covers everything. Users with *Deny config write* can neither save nor apply.

## Serving the GUI

The package installs the frontend to `/usr/local/www/10sense/` and a lighttpd include file, `scripts/OPNsense/Tensense/webgui.conf`, where lighttpd does not read it. Switching it on copies the include file to `/usr/local/etc/lighttpd_webgui/conf.d/10sense.conf`, which core's web GUI configuration includes. Then, on the web GUI's own address and port:

| URL | Served by |
| --- | --- |
| `/10sense/*` | the frontend's files; `assets/` cached for a year, the rest (`index.html`, the web app manifest, icons) checked every time |
| `/api/*` | core's API, unchanged |
| `/index.php` (also `?logout`) | core's login form, which the frontend's login page drives |
| `/xmlrpc.php` | core's HA configuration sync |
| everything else (`/`, `/dashboard`, `/ui/*`, `/*.php`, …) | the frontend's `index.html` |

The frontend's files get a Content-Security-Policy, `X-Frame-Options`, `X-Content-Type-Options` and `Referrer-Policy`, as legacy pages do; the include file's comments say what the policy allows and why.

The frontend can be installed as an app from the browser's menu (`app.webmanifest`). Chrome and Edge refuse that over HTTP and with a certificate the device does not trust, OPNsense's self-signed default included, also after the warning is clicked away.

Build the frontend into the plugin before building the package:

```sh
pnpm build:plugin   # writes os-10sense/src/www/10sense/ (gitignored), replacing what was there
```

On the firewall, as root:

```sh
configctl 10sense gui status    # {"enabled": "0|1", "installed": "0|1", "current": "0|1"}
configctl 10sense gui enable    # refused without the frontend; checks the configuration, restarts the web GUI
configctl 10sense gui disable   # back to the legacy GUI
```

- `enable` checks the complete web GUI configuration with `lighttpd -tt`. If lighttpd rejects it, the include file is removed again and lighttpd's error is shown; the web GUI is not restarted. Running it again changes nothing.
- `disable` is also the way back when the web GUI is unusable: from the console (option 8, shell) or SSH. It always restarts the web GUI. If configd is down as well: `rm /usr/local/etc/lighttpd_webgui/conf.d/10sense.conf` and `/usr/local/etc/rc.restart_webgui`.
- Removing the package switches it off first (`+PRE_DEINSTALL.post`). A new install switches it on. An upgrade of the package keeps it on or off: pkg sets `PKG_UPGRADE` for the old package's script, and `+POST_INSTALL.post` puts the new include file in place and checks it, or switches it off when that fails.
- At the end of boot, after the web GUI has started, `rc.syshook.d/start/50-10sense` checks the configuration and switches the include file off when lighttpd rejects it, for instance after a core or lighttpd update. An update that restarts the web GUI without a reboot is not covered: core writes the configuration and starts lighttpd in one function (`webgui_configure_do()`), with no hook in between, and `configctl webgui restart` calls it directly. Should the web GUI not come back after such an update, run `disable` from the console.

### Known gaps

The frontend is not ready for this yet, so install the package only to develop it:

- A user with *Deny config write* still sees the save buttons, and is refused by the firewall.
- A change of privileges shows in the navigation after the page is loaded again.
- The legacy GUI is unreachable. So the settings this plugin leaves to legacy pages have no GUI at all, and neither have changing the GUI language and requesting an OTP seed (both on core's password page, which stays at `/system_usermanager_passwordmg.php` for the frontend). The single sign-on links of the legacy login form are not shown.
- With HTTPS and the redirect from HTTP, `http://firewall/<page>` goes to `https://firewall/10sense/index.html`, so the frontend shows its start page instead of `<page>`: lighttpd rewrites before it redirects (see `webgui.conf`).

## Test

Needs Docker and a checkout of [opnsense/core](https://github.com/opnsense/core):

```sh
os-10sense/tests/run.sh [path/to/opnsense-core]          # the API; default: ../upstream/core, next to the main clone
os-10sense/tests/run-webgui.sh [path/to/opnsense-core]   # the include file and webgui.sh
```

`run.sh` runs core's real router, API authentication, ACL and config code in a PHP container, with a fixture `config.xml` and a stand-in for configd. Session requests use real PHP sessions; Phalcon, which core still uses to pick the language on that path, is stubbed. On a firewall, saving and `reconfigure` have been tried for the backup count and the startup beep only: whether the configd commands do their job there is untested. Restore and the crash reporter have not been run on a firewall at all, `finish_restore.php` has only been syntax checked, and a successful crash upload is untested.

`run-webgui.sh` writes the web GUI's `lighttpd.conf` with core's own `webgui_generate_config()` (HTTPS with the redirect from HTTP and HSTS), runs lighttpd (Alpine's, 1.4.85) with stand-ins for core's pages, and switches the include file on and off with `webgui.sh` and a stand-in for configctl. It checks the routing table above, the headers, caching and content types, compression, and that an include file lighttpd rejects is removed again. It uses the frontend from `pnpm build:plugin` when that is there, a small stand-in otherwise.

None of this has run on a firewall: FreeBSD's lighttpd version, the package hooks (`+PRE_DEINSTALL.post`, `+POST_INSTALL.post`, as `Mk/plugins.mk` of opnsense/plugins collects them), the boot hook, configctl calling configctl, and the session endpoint behind a real login are untested.

## Try it on a test firewall

Use a throwaway VM: these settings can lock you out.

```sh
scp -r os-10sense/src/opnsense/. root@FIREWALL:/usr/local/opnsense/
scp -r os-10sense/src/etc/. root@FIREWALL:/usr/local/etc/
scp -r os-10sense/src/www/. root@FIREWALL:/usr/local/www/   # after pnpm build:plugin
ssh root@FIREWALL rm -f /var/lib/php/tmp/opnsense_acl_cache.json
ssh root@FIREWALL service configd restart
curl -u "$KEY:$SECRET" https://FIREWALL/api/tensense/settings/get
```

To build a package instead, copy this directory to `sysutils/10sense` in a checkout of [opnsense/plugins](https://github.com/opnsense/plugins) on an OPNsense machine and run `make package`.

## Install the package

The package is `os-10sense`. Releases are published in a signed pkg repository at https://10sense.github.io/pkg/. On the firewall, as root, install it once by hand:

```sh
pkg add https://10sense.github.io/pkg/All/os-10sense-<version>.pkg
/usr/local/opnsense/scripts/firmware/register.php install os-10sense
```

`register.php` adds it to the configured plugins, as the Plugins tab does. Its install script puts the repository (`/usr/local/etc/pkg/repos/10sense.conf`) and the fingerprint of its signing key (`/usr/local/etc/pkg/fingerprints/10sense/`) in place, from copies in `/usr/local/opnsense/scripts/OPNsense/Tensense/pkg/`, on every install and upgrade. They are not files of the package, so removing it leaves them. From then on, System: Firmware updates it with the rest of the system, and the Plugins tab lists it. While 10sense.github.io/pkg is unreachable, the firmware update check fails, as it does for any other repository.

Removing it (`pkg delete os-10sense`, or the Plugins tab) switches the GUI back first. The repository and the fingerprint stay, so the Plugins tab still lists os-10sense and can install it again. To stop trusting the repository as well:

```sh
rm -r /usr/local/etc/pkg/repos/10sense.conf /usr/local/etc/pkg/fingerprints/10sense /var/db/pkg/repos/10sense
```

## Versioning

The plugin version is managed with [Changesets](https://github.com/changesets/changesets); only `os-10sense` takes part. `os-10sense/package.json` holds the version. `tools/plugin-version.mjs` copies it to `PLUGIN_VERSION` in `Makefile`, which is also the `v<version>` tag and GitHub release. Do not edit either by hand.

Add a changeset with each change that should ship:

```sh
pnpm changeset
```

Pick `os-10sense`, then `minor` for a feature or user-visible change, or `patch` for a fix. Below 1.0 do not pick `major`. pkg needs a plain dotted number, so there are no prerelease versions. Commit the generated `.changeset/*.md` file with the change.

CI fails a pull request that changes `os-10sense/`, `apps/frontend/` or `packages/` without adding a changeset. For a change that needs no release entry (a refactor, a test), add an empty one with `pnpm changeset add --empty`.

To ship:

1. **Version** (`.github/workflows/version.yml`) runs on each push to `main`. While changesets are pending, it keeps one pull request open, **os-10sense &lt;version&gt;**, on branch `changeset-release/main`. The PR is the result of `pnpm changeset:version`: it bumps `package.json`, updates `os-10sense/CHANGELOG.md`, removes the changesets and syncs the Makefile. Each push rebuilds it from `main`, so it always holds every pending changeset. The PR is made with the workflow's `GITHUB_TOKEN`, so CI does not run on it; Release runs the checks after the merge. This needs *Allow GitHub Actions to create and approve pull requests* in the repository's Actions settings. To recreate a closed PR, run Version by hand on `main`.
2. Review the changelog in the PR and merge it. That changes `package.json` on `main`, which starts **Release** (below). The notes of the GitHub release are this version's section of `CHANGELOG.md`.

## Release

The Release workflow (`.github/workflows/release.yml`) runs when a push to `main` changes `os-10sense/package.json` (the merged Version PR), or by hand. A push releases; if the version's tag already exists, the run builds and releases nothing. By hand it builds the package, and releases it only with `release` checked. It does the following:

1. It runs the frontend and plugin checks.
2. It builds the frontend and the package on FreeBSD (`package.yml`). The version is `PLUGIN_VERSION` (set by the Version PR). The `version` input only relabels a test build; a release must match `PLUGIN_VERSION`. A release from a branch other than `main`, or for a tag already on another commit, fails before the checks run.
3. It installs and removes the package on that FreeBSD machine as a test.
4. When it releases, it attests the package's build provenance, then creates the immutable release `v<version>` with the package and `SHA256SUMS`. Then it starts Publish on the publisher repository (`PUBLISHER_REPO`, 10sense/pkg) with a token from a GitHub App that can only start workflows there.

A release can only be made from `main`; the workflow fails early on any other branch. The App's client ID (`PUBLISHER_APP_CLIENT_ID`, a variable) and private key (`PUBLISHER_APP_KEY`, a secret) belong to the `release` environment, whose deployment branches are limited to `main`, so no workflow on another branch can use them.

The publisher, 10sense/pkg, stores no packages. Each run builds the catalog from the five newest releases here, by version: it downloads each package and `SHA256SUMS`, checks one against the other, and requires the package's build provenance attestation from `release.yml` on `main` (`gh attestation verify os-10sense-<version>.pkg --repo 10sense/10sense` shows it), because anyone with write access here can upload a release asset by hand. Packages released before attestations (0.8, 0.9, 0.11, 0.12) are accepted by their exact SHA-256 instead. Deleting a release withdraws that version on the next publish; the highest remaining version is the current one. It signs the catalog with `pkg repo` and the key in its `PKG_SIGNING_KEY` secret, then deploys it to GitHub Pages. pkg verifies the catalog's signature and the package checksums the catalog lists. A package file installed with `pkg add` is not verified.

CI builds and install-tests the package on pull requests that touch it. The Version PR raises `PLUGIN_VERSION` for each release (Release refuses a Makefile that differs from `package.json`): pkg only upgrades to a higher version, and the workflow refuses to reuse a tag on another commit. Release assets are never replaced: after a failed release, use **Re-run failed jobs**. **Re-run all jobs** rebuilds the package, which is not byte-identical to the one already released, so the release job stops.

## The GUI

The 10sense Settings tabs use this API (`apps/frontend/src/features/settings/stores/system/`). On a firewall without the plugin they are shown empty and disabled. A save sends only the changed fields, because an option list does not keep the order of what is selected.

- `dnsservers` is one comma separated string. A server's gateway is not in the GUI; it is kept, and follows its address.
- `http_redirect`, `dns_rebind_check` and `http_referer_check` are positive, as in the GUI. Upstream stores the opposite.

Settings the legacy pages have and the GUI doesn't (web GUI protocol, sudo group, swap file and others) are left as they are.

## Not covered

- Picture upload, authentication servers, login tester.
- The setup wizard: core already has an API for it (`/api/core/initial_setup/*`).
- The legacy check that the web GUI certificate is meant for server use.
- Like upstream, nothing stops a change that locks you out, such as a wrong port or listen interface.

## Upstream bugs noticed

- `ControllerRoot::doAuth()` removes the user of an expired session, but the dispatcher writes the session only after an action has run, so the removal is never saved.

- `crash_reporter.php` deletes the report even when the upload fails.
- `diag_backup.php`, keeping the console settings, tries to remove an unset one from the root instead of `<system>`.
- `system_general.php` compacts empty DNS server rows but not their gateway slots, so a gateway can move to another server.
- `system_advanced_misc.php` compares the chosen crypto modules with their descriptions, so its validation never rejects anything.
