# OPNsense Core API: OpenAPI definition

`opnsense-core.yaml` is an OpenAPI 3.1 definition of the OPNsense core MVC API. This is the JSON API under `/api/` that the web GUI uses to talk to the backend.

## Existing specs

No OpenAPI or Swagger files exist in `upstream/opnsense-core`. The official API docs are only an endpoint list, and third-party specs are far from complete. This spec is therefore generated from source.

## Scope

- **In scope:** every non-abstract controller in `src/opnsense/mvc/app/controllers/OPNsense/*/Api/`, including actions inherited from `ApiMutableModelControllerBase` and `ApiMutableServiceControllerBase`.
- **Out of scope:** legacy static PHP pages (`src/www/*.php`), because they have no API. Plugins (`os-*`) are also out of scope.

## Regenerate

```sh
python3 tools/opnsense-openapi/generate.py upstream/opnsense-core openapi/opnsense-core.yaml
```

The generator needs Python 3 and PyYAML, but no PHP. The Python dev tools are pinned in `tools/opnsense-openapi/requirements.txt`. Install them once into `.venv` (gitignored), then check the spec after regenerating it:

```sh
python3 -m venv .venv && .venv/bin/pip install -r tools/opnsense-openapi/requirements.txt
pnpm openapi:validate
```

It records the upstream commit in `info.version` and `info.description`.

Generate it from the release tag the test firewall runs (currently 26.7.11), not from upstream master. Core endpoints the frontend uses that are newer than that tag are listed by hand in `apps/frontend/src/lib/api.ts` (`NewerGetPath`), and their callers treat a 404 as unknown.

## How it is derived

- **Paths:** routes follow `OPNsense\Mvc\Router`: `/api/<module>/<controller>/<action>/<params...>`, in snake_case. The router turns a URL segment back into a class name by capitalising the first letter of each `_`-separated part, so in a controller's segment every capital starts a part: `DNatController` is `d_nat`, not `dnat`, which would look for `DnatController` and fail on a case-sensitive filesystem. Action names need no such care, because PHP matches methods case-insensitively. Required action arguments become path parameters. Optional trailing arguments produce extra path variants, for example `get_item` and `get_item/{uuid}`.
- **Typed operations:** calls to `searchBase`, `getBase`, `addBase`, `setBase`, `delBase` and `toggleBase`, plus the inherited `get`/`set` actions, use request and response schemas built from the model XML. Read schemas mirror `getNodes()`, where option fields are `OptionList` objects. Write schemas mirror `setNodes()`, where everything is a string.
- **Service actions:** inherited start, stop, restart, reconfigure and status actions are typed.
- **Custom actions:**
  - The HTTP method is inferred from `isPost()`, `getPost()`, `save()` and similar calls.
  - Parameter names come from `$this->request->get/getPost/hasPost('…')`.
  - Response bodies are a generic `object` unless the action streams output or exports CSV.
- **Dynamic routes:** two controllers implement `__call`. `diagnostics/log/{module}/{scope}[/{action}]` is described by hand. The Unbound `*_dot` aliases of the `*_forward` actions are generated.
- **Source links:** `x-opnsense-controller`, `x-opnsense-action` and `x-opnsense-model-path` point back to the PHP source.
- **Validation rules:** write schemas carry what the model XML validates, for clients that check a value before posting it:
  - `Required` becomes `x-opnsense-required: true`, plus `minLength: 1` on strings. Upstream's Required means "not empty". Objects get no `required` list, because a partial `set` may leave fields out.
  - `Mask` becomes `pattern` where the PHP regex has no flags. `x-opnsense-mask` keeps the original either way.
  - `MinimumValue`/`MaximumValue` stay `x-opnsense-minimum`/`x-opnsense-maximum`, as strings like the values.
  - `ValidationMessage` becomes `x-opnsense-validation-message`.
  - The field type's settings (for example `IpAllowed`, `NetMaskAllowed`, `AsList`) become `x-opnsense-field-options`, as strings.
  - A field's own `Constraints` become `x-opnsense-constraints`: `type`, `message` and the constraint's options. References to other fields' constraints are left out.
  - Each `SetIfConstraint` is also a standard `if`/`then` in the object's `allOf`: the field is not empty while the other field has the given value.

## Known limitations

- Custom actions have untyped responses, and their request properties are untyped (`{}`).
- Some actions answer both GET and POST, for example by returning cached data on GET and running a check on POST. These are documented with the method the GUI uses.
- The router also accepts camelCase and lowercase action names, because PHP method names are case-insensitive. The spec lists only the canonical snake_case form.
- `x-opnsense-mask` holds PHP PCRE patterns. Only those without flags are also a JSON Schema `pattern`. A flag such as `/i` has no equivalent there.
- What a field type checks in PHP (an IP address for `NetworkField`, a host name for `HostnameField`) is not described. Clients go by `x-opnsense-field-type` and `x-opnsense-field-options`.
- `UniqueConstraint`, `ModelRelationField` and other checks against other records are listed but can only be checked by the firewall.

## Checks run

- The spec validates with `openapi-spec-validator` (`pnpm openapi:validate`).
- 718 distinct `/api/...` URLs referenced in views, JS and PHP were matched against the spec. The 33 that did not match are all string-concatenated prefixes or camelCase spellings, and their targets exist in the spec.
