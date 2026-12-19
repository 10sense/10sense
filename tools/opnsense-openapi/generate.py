#!/usr/bin/env python3
"""
Generate an OpenAPI 3.1 definition for the OPNsense core MVC API (/api/...).

Scope: only MVC API controllers (src/opnsense/mvc/app/controllers/*/*/Api/*Controller.php).
Legacy static PHP pages (src/www/*.php) have no API and are intentionally out of scope.

The generator statically analyses the PHP controllers (no PHP runtime needed):
  * routing follows OPNsense\\Mvc\\Router: /api/<module>/<controller>/<action>[/<param>...]
  * inherited base-class actions (ApiMutableModelControllerBase, ApiMutableServiceControllerBase)
  * calls to searchBase/getBase/addBase/setBase/delBase/toggleBase are mapped to typed
    request/response schemas derived from the model XML definitions
  * $this->request->get/getPost/hasPost('x') usages become query parameters / body properties

Usage: generate.py <opnsense-core checkout> <output.yaml>
"""
import os
import re
import sys
import glob
import xml.etree.ElementTree as ET

import yaml

# ---------------------------------------------------------------------------
# PHP light-weight parsing helpers
# ---------------------------------------------------------------------------


def blank_php(src):
    """Return a copy of src with comments and string contents replaced by spaces (same length)."""
    out = list(src)
    i, n = 0, len(src)
    while i < n:
        c = src[i]
        if src.startswith('//', i) or (c == '#' and not src.startswith('#[', i)):
            j = src.find('\n', i)
            j = n if j == -1 else j
            for k in range(i, j):
                out[k] = ' '
            i = j
        elif src.startswith('/*', i):
            j = src.find('*/', i + 2)
            j = n if j == -1 else j + 2
            for k in range(i, j):
                if out[k] != '\n':
                    out[k] = ' '
            i = j
        elif c in '\'"':
            j = i + 1
            while j < n and src[j] != c:
                j += 2 if src[j] == '\\' else 1
            for k in range(i + 1, min(j, n)):
                if out[k] != '\n':
                    out[k] = ' '
            i = j + 1
        elif src.startswith('<<<', i):  # heredoc / nowdoc
            m = re.match(r"<<<\s*['\"]?(\w+)['\"]?", src[i:])
            if not m:
                i += 3
                continue
            end = re.compile(r'^\s*' + m.group(1) + r'\b', re.M)
            m2 = end.search(src, i + m.end())
            j = m2.end() if m2 else n
            for k in range(i + m.end(), j):
                if out[k] != '\n':
                    out[k] = ' '
            i = j
        else:
            i += 1
    return ''.join(out)


def match_close(code, pos, open_c, close_c):
    """code[pos] == open_c; return index of matching close_c."""
    depth = 0
    for i in range(pos, len(code)):
        if code[i] == open_c:
            depth += 1
        elif code[i] == close_c:
            depth -= 1
            if depth == 0:
                return i
    return len(code) - 1


def split_top(text, code):
    """split text on top-level commas (code is blanked equivalent of text)."""
    parts, depth, start = [], 0, 0
    for i, c in enumerate(code):
        if c in '([{':
            depth += 1
        elif c in ')]}':
            depth -= 1
        elif c == ',' and depth == 0:
            parts.append(text[start:i])
            start = i + 1
    parts.append(text[start:])
    return [p.strip() for p in parts if p.strip()]


def php_literal(expr):
    expr = expr.strip()
    m = re.fullmatch(r"'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\"", expr)
    if m:
        return m.group(1) if m.group(1) is not None else m.group(2)
    return None


def parse_docblock(doc):
    if not doc:
        return None
    lines = []
    for line in doc.strip()[3:-2].splitlines():
        line = re.sub(r'^\s*\*\s?', '', line).rstrip()
        if line.startswith('@'):
            break
        lines.append(line)
    text = '\n'.join(lines).strip()
    return text or None


class PhpMethod:
    def __init__(self, name, visibility, params, body, code_body, doc, cls):
        self.name = name
        self.visibility = visibility
        self.params = params  # list of (name, has_default)
        self.body = body
        self.code_body = code_body
        self.doc = doc
        self.cls = cls


class PhpClass:
    def __init__(self, path):
        self.path = path
        src = open(path, encoding='utf-8', errors='replace').read()
        code = blank_php(src)
        self.src, self.code = src, code
        m = re.search(r'^namespace\s+([\w\\]+)\s*;', code, re.M)
        self.namespace = m.group(1) if m else ''
        self.uses = {}
        for m in re.finditer(r'^use\s+([\w\\]+)(?:\s+as\s+(\w+))?\s*;', code, re.M):
            fq = m.group(1)
            self.uses[m.group(2) or fq.split('\\')[-1]] = fq
        m = re.search(r'^\s*(abstract\s+|final\s+)?class\s+(\w+)(?:\s+extends\s+([\w\\]+))?', code, re.M)
        self.valid = m is not None
        if not self.valid:
            return
        self.abstract = bool(m.group(1) and 'abstract' in m.group(1))
        self.name = m.group(2)
        self.fqcn = self.namespace + '\\' + self.name
        self.parent = self.resolve(m.group(3)) if m.group(3) else None
        self.statics = {}
        for m in re.finditer(r'(?:protected|public|private)\s+static\s+(?:\??[\w\\]+\s+)?\$(\w+)\s*=\s*', code):
            end = code.find(';', m.end())
            val = src[m.end():end].strip()
            lit = php_literal(val)
            if lit is not None:
                self.statics[m.group(1)] = lit.replace('\\\\', '\\')
            elif val in ('true', 'false', 'null'):
                self.statics[m.group(1)] = {'true': True, 'false': False, 'null': None}[val]
            else:
                self.statics[m.group(1)] = val
        self.methods = {}
        for m in re.finditer(r'((?:(?:public|protected|private|static|final|abstract)\s+)*)function\s+(\w+)\s*\(', code):
            mods = m.group(1)
            vis = 'public'
            for v in ('private', 'protected'):
                if v in mods:
                    vis = v
            p_open = m.end() - 1
            p_close = match_close(code, p_open, '(', ')')
            params = []
            for p in split_top(src[p_open + 1:p_close], code[p_open + 1:p_close]):
                pm = re.search(r'\$(\w+)', p)
                if pm:
                    params.append((pm.group(1), '=' in p, p.lstrip().startswith('...') or '...$' in p))
            nxt = re.compile(r'[{;]').search(code, p_close)
            body = code_body = ''
            if nxt and code[nxt.start()] == '{':
                b_close = match_close(code, nxt.start(), '{', '}')
                body = src[nxt.start():b_close + 1]
                code_body = code[nxt.start():b_close + 1]
            # docblock immediately preceding the declaration
            doc = None
            head = src[:m.start()].rstrip()
            if head.endswith('*/'):
                dstart = head.rfind('/**')
                if dstart != -1:
                    doc = parse_docblock(head[dstart:])
            self.methods[m.group(2)] = PhpMethod(m.group(2), vis, params, body, code_body, doc, self)

    def resolve(self, name):
        name = name.lstrip('\\') if name.startswith('\\') else name
        if '\\' in name and not name.startswith(tuple(self.uses)):
            return name
        first = name.split('\\')[0]
        if first in self.uses:
            return self.uses[first] + name[len(first):]
        return self.namespace + '\\' + name


# ---------------------------------------------------------------------------
# Model XML -> JSON schema
# ---------------------------------------------------------------------------

BASE_KINDS = {
    'ArrayField': 'array',
    'ContainerField': 'container',
    'BaseListField': 'list',
    'BaseSetField': 'set',
    'BooleanField': 'bool',
    'IntegerField': 'int',
    'NumericField': 'num',
    'AutoNumberField': 'int',
    'JsonField': 'json',
}


class FieldTypeIndex:
    """Resolve field type class names (incl. module-local ones) to a base kind."""

    def __init__(self, models_root):
        self.classes = {}
        for path in glob.glob(os.path.join(models_root, '**', 'FieldTypes', '*.php'), recursive=True):
            c = PhpClass(path)
            if not c.valid:
                continue
            # field type files may declare multiple classes
            for m in re.finditer(r'^\s*(?:abstract\s+|final\s+)?class\s+(\w+)(?:\s+extends\s+([\w\\]+))?',
                                 c.code, re.M):
                self.classes[c.namespace + '\\' + m.group(1)] = c.resolve(m.group(2)) if m.group(2) else None

    def kind(self, fqcn, depth=0):
        short = fqcn.split('\\')[-1]
        if fqcn.startswith('OPNsense\\Base\\FieldTypes\\') and short in BASE_KINDS:
            return BASE_KINDS[short]
        parent = self.classes.get(fqcn)
        if parent is None or depth > 20:
            return 'string'
        return self.kind(parent, depth + 1)


class ModelSchemaBuilder:
    def __init__(self, root, components, ftypes):
        self.models_root = os.path.join(root, 'src/opnsense/mvc/app/models')
        self.components = components
        self.ftypes = ftypes
        self.cache = {}

    def load(self, model_class):
        """return (xml items element, model module namespace, component prefix) for model class."""
        if model_class in self.cache:
            return self.cache[model_class]
        parts = model_class.strip('\\').split('\\')
        path = os.path.join(self.models_root, *parts) + '.xml'
        res = None
        if os.path.isfile(path):
            items = ET.parse(path).getroot().find('items')
            if items is not None:
                res = (items, '\\'.join(parts[:-1]), ''.join(parts[1:]), path)
        self.cache[model_class] = res
        return res

    def field_kind(self, el, ns):
        t = el.get('type')
        if t is None:
            return 'container'
        if t.startswith('.\\'):
            fq = ns + '\\FieldTypes\\' + t[2:]
        elif t.startswith('..\\'):
            fq = '\\'.join(ns.split('\\')[:-1]) + '\\' + t[3:]
        elif '\\' in t:
            fq = t.lstrip('\\')
        else:
            fq = 'OPNsense\\Base\\FieldTypes\\' + t
        return self.ftypes.kind(fq), t

    @staticmethod
    def child_text(el, name):
        c = el.find(name)
        return c.text.strip() if c is not None and c.text else None

    # Child elements of a field that are not field options (see leaf_schema).
    NOT_OPTIONS = ('Required', 'Default', 'Constraints', 'OptionValues', 'ValidationMessage', 'Mask',
                   'BlankDesc', 'Model', 'Volatile', 'Internal', 'MinimumValue', 'MaximumValue')

    def field_options(self, el):
        """The field type's settings, e.g. {'IpAllowed': 'N'}: leaf children that are no rule of their own."""
        opts = {}
        for c in el:
            if c.tag in self.NOT_OPTIONS or len(list(c)) > 0:
                continue
            opts[c.tag] = (c.text or '').strip()
        return opts

    def constraints(self, el):
        """A field's own constraints, as upstream's model XML gives them. References to the
        constraints of other fields only make upstream check those again, so they are left out."""
        node = el.find('Constraints')
        if node is None:
            return []
        out = []
        for c in node:
            if c.find('type') is None:
                continue
            entry = {'name': c.tag}
            for opt in c:
                if opt.tag == 'ValidationMessage':
                    entry['message'] = (opt.text or '').strip()
                elif len(list(opt)) > 0:
                    entry[opt.tag] = [(v.text or '').strip() for v in opt]
                else:
                    entry[opt.tag] = (opt.text or '').strip()
            out.append(entry)
        return out

    @staticmethod
    def ecma_pattern(mask):
        """A PHP regex as a JSON Schema pattern, or None where its flags have no equivalent."""
        m = re.match(r'^/(.*)/([a-z]*)$', mask, re.S)
        if not m or m.group(2):
            return None
        # PCRE syntax that ECMA regexes lack: \A \z \Z \h \R anchors and escapes, possessive
        # quantifiers, atomic groups and inline flags.
        if re.search(r'\\[AzZhRGK]|[*+?}]\+|\(\?>|\(\?[a-zA-Z]', m.group(1)):
            return None
        return m.group(1)

    def options(self, el):
        ov = el.find('OptionValues')
        if ov is None:
            return None
        keys = []
        for o in ov.iter():
            if o is ov:
                continue
            if len(list(o)) == 0:
                keys.append(o.get('value', o.tag))
        return keys

    def leaf_schema(self, el, kind, ftype, mode):
        """mode: read | write | row"""
        desc = []
        required = self.child_text(el, 'Required') == 'Y'
        default = self.child_text(el, 'Default')
        multiple = self.child_text(el, 'Multiple') == 'Y'
        aslist = self.child_text(el, 'AsList') == 'Y'
        s = {}
        if kind == 'list' and mode == 'read':
            s = {'$ref': '#/components/schemas/OptionList'}
            opts = self.options(el)
            if opts:
                s = {'allOf': [s], 'description': 'Options: ' + ', '.join(opts)}
            return s
        if kind == 'set' and aslist and mode == 'read':
            return {'$ref': '#/components/schemas/OptionList'}
        if kind == 'bool':
            s = {'type': 'string', 'enum': ['0', '1']}
        elif kind in ('int', 'num'):
            s = {'type': 'string', 'pattern': r'^-?[0-9]*(\.[0-9]+)?$' if kind == 'num' else r'^-?[0-9]*$'}
            for k, lbl in (('MinimumValue', 'minimum'), ('MaximumValue', 'maximum')):
                v = self.child_text(el, k)
                if v is not None:
                    s['x-opnsense-' + lbl] = v
        elif kind == 'json':
            s = {'type': 'string', 'contentMediaType': 'application/json'}
        else:
            s = {'type': 'string'}
            opts = self.options(el) if kind == 'list' else None
            if opts:
                if multiple:
                    desc.append('Comma separated list of: ' + ', '.join(opts))
                else:
                    s['enum'] = ([] if required else ['']) + opts
            elif kind in ('list', 'set') and (multiple or kind == 'set'):
                desc.append('Comma separated list' if kind == 'set' else 'Comma separated list (multiple selection)')
            mask = self.child_text(el, 'Mask')
            if mask:
                s['x-opnsense-mask'] = mask
        if default is not None and mode == 'write':
            if 'enum' in s and default not in s['enum']:
                # upstream inconsistency (default not among options), keep informational only
                s['x-opnsense-default'] = default
            else:
                s['default'] = default
        if ftype not in ('TextField', 'BooleanField', 'IntegerField', 'OptionField'):
            s['x-opnsense-field-type'] = ftype
        if mode == 'write':
            self.write_rules(el, kind, s)
        if desc:
            s['description'] = '. '.join(desc)
        return s

    def write_rules(self, el, kind, s):
        """What upstream validates, for clients that check a value before they post it."""
        if self.child_text(el, 'Required') == 'Y':
            # Upstream's Required is "not empty"; JSON Schema's `required` is "present", and a
            # partial `set` may leave a field out, so the objects get no `required` list.
            s['x-opnsense-required'] = True
            if kind != 'bool' and s.get('type') == 'string':
                s['minLength'] = 1
        mask = self.child_text(el, 'Mask')
        if mask and 'pattern' not in s:
            pattern = self.ecma_pattern(mask)
            if pattern is not None:
                s['pattern'] = pattern
        message = self.child_text(el, 'ValidationMessage')
        if message:
            s['x-opnsense-validation-message'] = message
        opts = self.field_options(el)
        if opts:
            s['x-opnsense-field-options'] = opts
        rules = self.constraints(el)
        if rules:
            s['x-opnsense-constraints'] = rules

    def node_schema(self, el, ns, prefix, path, mode):
        """schema for container element el (children are fields)."""
        props, conditions = {}, []
        for child in el:
            if child.tag in ('Required', 'Default', 'Constraints', 'OptionValues', 'ValidationMessage',
                             'Multiple', 'Mask', 'BlankDesc', 'Model', 'AsList', 'Volatile', 'Internal'):
                continue
            kind, ftype = self.field_kind(child, ns) if child.get('type') else ('container', None)
            cpath = path + [child.tag]
            if kind == 'array':
                ref = self.array_item(child, ns, prefix, cpath, mode)
                props[child.tag] = {
                    'type': 'object',
                    'description': 'Keyed by item uuid',
                    'additionalProperties': {'$ref': ref},
                }
            elif kind == 'container':
                props[child.tag] = self.node_schema(child, ns, prefix, cpath, mode)
            else:
                if child.get('Volatile') == 'true' or self.child_text(child, 'Volatile') == 'Y':
                    pass
                props[child.tag] = self.leaf_schema(child, kind, ftype, mode)
                if mode == 'write':
                    conditions.extend(self.set_if(child))
        s = {'type': 'object', 'properties': props}
        if conditions:
            s['allOf'] = conditions
        if mode == 'read':
            s['additionalProperties'] = {
                'type': 'string',
                'description': "'%<field>' keys carry a human readable description of <field>",
            }
        return s

    def set_if(self, el):
        """SetIfConstraint as JSON Schema: the field is not empty while another one has a value."""
        out = []
        for c in self.constraints(el):
            if c.get('type') != 'SetIfConstraint' or not c.get('field'):
                continue
            other, check = c['field'], c.get('check', '')
            out.append({
                'if': {'properties': {other: {'const': check}}, 'required': [other]},
                'then': {'properties': {el.tag: {'minLength': 1}}, 'required': [el.tag]},
            })
        return out

    def comp_name(self, prefix, path, suffix):
        parts = [prefix] + [p[:1].upper() + p[1:] for p in path] + [suffix]
        return re.sub(r'[^A-Za-z0-9_]', '_', ''.join(parts))

    def array_item(self, el, ns, prefix, path, mode):
        name = self.comp_name(prefix, path, 'Item' + mode.capitalize())
        if name not in self.components:
            self.components[name] = {}  # recursion guard
            self.components[name] = self.node_schema(el, ns, prefix, path, mode)
        return '#/components/schemas/' + name

    def row_item(self, el, ns, prefix, path, fields=None):
        name = self.comp_name(prefix, path, 'Row')
        if fields:
            name += '_' + '_'.join(sorted(fields))[:40]
            name = re.sub(r'[^A-Za-z0-9_]', '_', name)
        if name in self.components:
            return '#/components/schemas/' + name
        props = {'uuid': {'type': 'string', 'format': 'uuid'}}

        def walk(node, pfx):
            for child in node:
                if child.tag in ('Required', 'Default', 'Constraints', 'OptionValues', 'ValidationMessage',
                                 'Multiple', 'Mask', 'BlankDesc', 'Model', 'AsList'):
                    continue
                if child.get('type') is None:
                    walk(child, pfx + child.tag + '.')
                    continue
                kind, _ = self.field_kind(child, ns)
                if kind == 'array':
                    continue
                if kind == 'container':
                    walk(child, pfx + child.tag + '.')
                    continue
                key = pfx + child.tag
                if fields and key not in fields:
                    continue
                props[key] = {'type': 'string'}
        walk(el, '')
        self.components[name] = {
            'type': 'object', 'properties': props,
            'additionalProperties': {
                'type': 'string',
                'description': "'%<field>' keys carry a human readable description of <field>",
            },
        }
        return '#/components/schemas/' + name

    def find(self, model_class, path):
        m = self.load(model_class)
        if m is None:
            return None
        items, ns, prefix, _ = m
        el = items
        for step in [p for p in path.split('.') if p]:
            el = el.find(step)
            if el is None:
                return None
        return el, ns, prefix

    def model_ref(self, model_class, mode):
        m = self.load(model_class)
        if m is None:
            return None
        items, ns, prefix, _ = m
        name = prefix + mode.capitalize()
        if name not in self.components:
            self.components[name] = {}
            self.components[name] = self.node_schema(items, ns, prefix, [], mode)
        return '#/components/schemas/' + name

    def item_ref(self, model_class, path, mode):
        f = self.find(model_class, path)
        if f is None:
            return None
        el, ns, prefix = f
        kind = self.field_kind(el, ns)[0] if el.get('type') else 'container'
        steps = [p for p in path.split('.') if p]
        if kind == 'array':
            return self.array_item(el, ns, prefix, steps, mode)
        name = self.comp_name(prefix, steps, mode.capitalize())
        if name not in self.components:
            self.components[name] = {}
            self.components[name] = self.node_schema(el, ns, prefix, steps, mode)
        return '#/components/schemas/' + name

    def row_ref(self, model_class, path, fields=None):
        f = self.find(model_class, path)
        if f is None:
            return None
        el, ns, prefix = f
        return self.row_item(el, ns, prefix, [p for p in path.split('.') if p], fields)


# ---------------------------------------------------------------------------
# API extraction
# ---------------------------------------------------------------------------


def snake(name):
    s = re.sub(r'(?<=[a-z0-9])([A-Z])', r'_\1', name)
    return s.lower()


def controller_url(name):
    """
    The URL segment the Router turns back into this controller's class: it
    capitalises the first letter of each '_'-separated part and nothing else
    (Router.php: ucwords($element, '_')), so every capital starts a part, e.g.
    DNat -> d_nat, not dnat (which would load DnatController, not found on a
    case-sensitive filesystem). Actions keep `snake`: PHP matches methods
    case-insensitively.
    """
    return re.sub(r'(?<!^)([A-Z])', r'_\1', name).lower()


CALL_RE = re.compile(r'\$this->(\w+)\s*\(')
REQ_RE = re.compile(r'\$this->request->(get|getPost|hasPost|getQuery|has|hasQuery)\s*\(')

COMMON_RESPONSES = {
    '401': {'$ref': '#/components/responses/Unauthorized'},
    '403': {'$ref': '#/components/responses/Forbidden'},
}


def ref(name):
    return {'$ref': '#/components/schemas/' + name}


def json_resp(schema, description='Successful response'):
    return {'description': description, 'content': {'application/json': {'schema': schema}}}


class Analyzer:
    def __init__(self, root):
        self.root = root
        self.ctrl_root = os.path.join(root, 'src/opnsense/mvc/app/controllers')
        self.classes = {}
        for path in glob.glob(os.path.join(self.ctrl_root, '**', '*.php'), recursive=True):
            c = PhpClass(path)
            if c.valid:
                self.classes[c.fqcn] = c
        self.components = {}
        self.models = ModelSchemaBuilder(
            root, self.components, FieldTypeIndex(os.path.join(root, 'src/opnsense/mvc/app/models')))
        self.stats = {'controllers': 0, 'operations': 0, 'paths': 0}

    def chain(self, c):
        out = []
        while c is not None:
            out.append(c)
            c = self.classes.get(c.parent) if c.parent else None
        return out

    def static(self, chain, name):
        for c in chain:
            if name in c.statics:
                return c.statics[name]
        return None

    def method(self, chain, name):
        for c in chain:
            if name in c.methods:
                return c.methods[name]
        return None

    def gather_body(self, chain, m, depth=0, seen=None):
        """body of method, inlining $this->helper() calls (non-base helpers), returns list of (src, code)."""
        seen = seen or set()
        seen.add(m.name)
        bodies = [(m.body, m.code_body, m)]
        if depth >= 2:
            return bodies
        for cm in CALL_RE.finditer(m.code_body):
            name = cm.group(1)
            if name in seen or name in ('getModel', 'save', 'validate'):
                continue
            # The framework's helpers (searchBase, setBase, ...) are typed
            # elsewhere; a module's own (FilterBaseController's
            # moveRuleBeforeBase, ...) hold what its actions check.
            hm = self.method(chain, name)
            if hm is None or hm.cls.fqcn.startswith('OPNsense\\Base\\'):
                continue
            bodies += self.gather_body(chain, hm, depth + 1, seen)
        return bodies

    def call_args(self, body, code, func):
        """yield argument lists (raw source) for calls to $this->func(...) in body."""
        for m in re.finditer(r'\$this->' + func + r'\s*\(', code):
            o = m.end() - 1
            c = match_close(code, o, '(', ')')
            yield split_top(body[o + 1:c], code[o + 1:c])

    def resolve_arg(self, expr, chain, params):
        lit = php_literal(expr)
        if lit is not None:
            return lit
        m = re.fullmatch(r'(?:static|self)::\$(\w+)', expr.strip())
        if m:
            v = self.static(chain, m.group(1))
            return v if isinstance(v, str) else None
        return None

    def request_keys(self, bodies):
        keys = {}
        for body, code, _ in bodies:
            for m in REQ_RE.finditer(code):
                o = m.end() - 1
                c = match_close(code, o, '(', ')')
                args = split_top(body[o + 1:c], code[o + 1:c])
                if not args:
                    continue
                k = php_literal(args[0])
                if k:
                    keys.setdefault(k, set()).add(m.group(1))
        return keys

    # -----------------------------------------------------------------
    def build(self):
        paths = {}
        tags = {}
        api_ctrls = sorted(
            (c for c in self.classes.values()
             if re.search(r'/controllers/[^/]+/[^/]+/Api/[^/]+Controller\.php$', c.path)
             and not c.abstract and c.name.endswith('Controller')),
            key=lambda c: c.path)
        for c in api_ctrls:
            rel = os.path.relpath(c.path, self.ctrl_root).split(os.sep)
            module_dir, ctrl = rel[1], c.name[:-len('Controller')]
            module_url, ctrl_url = module_dir.lower(), controller_url(ctrl)
            chain = self.chain(c)
            self.stats['controllers'] += 1
            tag = module_dir
            tags.setdefault(tag, {'name': tag, 'description': f'OPNsense {module_dir} module'})
            seen = set()
            actions = []
            for cc in chain:
                for name, m in cc.methods.items():
                    if name.endswith('Action') and m.visibility == 'public' and name not in seen:
                        seen.add(name)
                        actions.append(m)
            dyn = self.method(chain, '__call')
            for m in sorted(actions, key=lambda x: x.name):
                self.add_action(paths, c, chain, module_url, ctrl_url, m, tag)
            if dyn is not None and not dyn.cls.fqcn.startswith('OPNsense\\Base'):
                self.add_dynamic(paths, c, chain, module_url, ctrl_url, dyn, tag, actions)
        self.stats['paths'] = len(paths)
        return paths, sorted(tags.values(), key=lambda t: t['name'])

    # -----------------------------------------------------------------
    def add_dynamic(self, paths, c, chain, module_url, ctrl_url, dyn, tag, actions):
        if c.name == 'LogController':
            base = f'/{module_url}/{ctrl_url}'
            params = [
                {'name': 'module', 'in': 'path', 'required': True, 'schema': {'type': 'string'},
                 'description': 'Log module, e.g. core, system, firewall'},
                {'name': 'scope', 'in': 'path', 'required': True, 'schema': {'type': 'string'},
                 'description': 'Log scope / file, e.g. gateways, boot, filter'},
            ]
            grid = self.grid_body(extra={
                'severity': {'oneOf': [{'type': 'string'}, {'type': 'array', 'items': {'type': 'string'}}]},
                'validFrom': {'type': 'string'},
            })
            paths[base + '/{module}/{scope}'] = {'post': {
                'tags': [tag], 'operationId': 'diagnostics_log_search',
                'summary': 'Search log entries of <module>/<scope>',
                'x-opnsense-controller': c.fqcn,
                'parameters': params,
                'requestBody': grid,
                'responses': {'200': json_resp(ref('SearchResult')), **COMMON_RESPONSES},
            }}
            act = {'name': 'action', 'in': 'path', 'required': True,
                   'schema': {'type': 'string', 'enum': ['clear', 'export', 'live']}}
            paths[base + '/{module}/{scope}/{action}'] = {
                'get': {
                    'tags': [tag], 'operationId': 'diagnostics_log_export_or_stream',
                    'summary': 'Export (export: text/csv) or live tail (live: text/event-stream) a log',
                    'x-opnsense-controller': c.fqcn,
                    'parameters': params + [act],
                    'responses': {'200': {'description': 'CSV export or event stream', 'content': {
                        'text/csv': {'schema': {'type': 'string'}},
                        'text/event-stream': {'schema': {'type': 'string'}}}}, **COMMON_RESPONSES},
                },
                'post': {
                    'tags': [tag], 'operationId': 'diagnostics_log_clear',
                    'summary': 'Clear a log (action=clear)',
                    'x-opnsense-controller': c.fqcn,
                    'parameters': params + [act],
                    'responses': {'200': json_resp({'type': 'object', 'properties': {
                        'status': {'type': 'string', 'example': 'ok'}}}), **COMMON_RESPONSES},
                },
            }
            self.stats['operations'] += 3
            return
        # Unbound style: <x>Dot<y>Action proxied to <x>Forward<y>Action
        if re.search(r"preg_replace\('/Dot/', 'Forward'", dyn.body):
            for m in sorted(actions, key=lambda x: x.name):
                if 'Forward' in m.name:
                    alias = PhpMethod(m.name.replace('Forward', 'Dot'), 'public', m.params, m.body,
                                      m.code_body, (m.doc or '') + '\n(DNS over TLS variant)', m.cls)
                    self.add_action(paths, c, chain, module_url, ctrl_url, alias, tag)

    # -----------------------------------------------------------------
    def grid_body(self, extra=None):
        props = {
            'current': {'type': 'integer', 'default': 1, 'description': 'Page number (1-based)'},
            'rowCount': {'type': 'integer', 'description': 'Rows per page, -1 for all'},
            'searchPhrase': {'type': 'string', 'description': 'Space separated search tokens (AND)'},
            'sort': {'type': 'object', 'additionalProperties': {'type': 'string', 'enum': ['asc', 'desc']},
                     'description': 'Single key {"<field>": "asc|desc"}'},
        }
        props.update(extra or {})
        return {'content': {'application/json': {'schema': {'type': 'object', 'properties': props}}}}

    def grid_query(self):
        return [
            {'name': 'current', 'in': 'query', 'schema': {'type': 'integer', 'default': 1}},
            {'name': 'rowCount', 'in': 'query', 'schema': {'type': 'integer'}},
            {'name': 'searchPhrase', 'in': 'query', 'schema': {'type': 'string'}},
        ]

    def add_action(self, paths, c, chain, module_url, ctrl_url, m, tag):
        action = m.name[:-len('Action')]
        action_url = snake(action)
        base = f'/{module_url}/{ctrl_url}/{action_url}'
        bodies = self.gather_body(chain, m)
        code_all = '\n'.join(b[1] for b in bodies)
        src_all = '\n'.join(b[0] for b in bodies)
        model_class = self.static(chain, 'internalModelClass')
        model_name = self.static(chain, 'internalModelName')
        from_base = m.cls.fqcn.startswith('OPNsense\\Base\\')

        op = {
            'tags': [tag],
            'summary': (m.doc.splitlines()[0] if m.doc else action_url.replace('_', ' ')),
            'x-opnsense-controller': c.fqcn,
            'x-opnsense-action': m.name,
        }
        if m.doc and len(m.doc.splitlines()) > 1:
            op['description'] = m.doc
        if from_base:
            op['x-opnsense-inherited-from'] = m.cls.fqcn

        methods = None
        body_schema = None
        response = json_resp({'type': 'object'})
        query = []
        extra_body = {}
        kind = 'custom'

        def first_args(func):
            return next(iter(self.call_args(*next(
                ((b, cd) for b, cd, _ in bodies if re.search(r'\$this->' + func + r'\s*\(', cd)),
                ('', '')), func)), None)

        def has_call(func):
            return re.search(r'\$this->' + func + r'\s*\(', code_all) is not None

        # ---- base class specials ------------------------------------------------
        # an override of set that calls the base one keeps its POST contract
        inherits_set = action == 'set' and re.search(r'parent::setAction\s*\(', code_all) is not None
        if inherits_set or (from_base and m.cls.name == 'ApiMutableModelControllerBase' and action in ('get', 'set')):
            r = self.models.model_ref(model_class, 'read' if action == 'get' else 'write') if model_class else None
            sch = {'type': 'object', 'properties': {model_name: {'$ref': r}}} if r else {'type': 'object'}
            if action == 'get':
                methods, response, kind = ['get'], json_resp(sch, 'Current settings'), 'get'
            else:
                methods, body_schema, kind = ['post'], sch, 'set'
                response = json_resp(ref('SaveResult'))
        elif from_base and m.cls.name == 'ApiMutableServiceControllerBase':
            methods = ['get'] if action == 'status' else ['post']
            response = json_resp(ref({'status': 'ServiceStatus', 'reconfigure': 'ReconfigureResult'}.get(
                action, 'ServiceActionResult')))
            kind = 'service'
            svc = self.static(chain, 'internalServiceName')
            if svc:
                op['x-opnsense-configd-service'] = svc
        elif has_call('searchBase'):
            args = first_args('searchBase') or []
            path = self.resolve_arg(args[0], chain, m.params) if args else None
            fields = None
            if len(args) > 1 and args[1].strip().startswith(('[', 'array(')):
                fields = [x for x in (php_literal(a) for a in re.findall(r"'[^']*'|\"[^\"]*\"", args[1])) if x]
            rr = self.models.row_ref(model_class, path, fields) if (model_class and path) else None
            methods, kind = ['get', 'post'], 'search'
            response = json_resp({'allOf': [ref('SearchResult'), {'type': 'object', 'properties': {
                'rows': {'type': 'array', 'items': {'$ref': rr} if rr else {'type': 'object'}}}}]})
            if path:
                op['x-opnsense-model-path'] = path
        elif has_call('searchRecordsetBase'):
            methods, kind = ['get', 'post'], 'search'
            response = json_resp(ref('SearchResult'))
        # An action that reads the record before saving it (Routes setroute) is a write.
        elif has_call('addBase') or has_call('setBase'):
            fn = 'addBase' if has_call('addBase') else 'setBase'
            args = first_args(fn) or []
            key = self.resolve_arg(args[0], chain, m.params) if args else None
            path = self.resolve_arg(args[1], chain, m.params) if len(args) > 1 else None
            r = self.models.item_ref(model_class, path, 'write') if (model_class and path) else None
            methods, kind = ['post'], fn[:3] + 'Item'
            body_schema = ({'type': 'object', 'required': [key], 'properties': {key: {'$ref': r}}}
                           if key and r else {'type': 'object'})
            response = json_resp(ref('AddResult' if fn == 'addBase' else 'SaveResult'))
            if path:
                op['x-opnsense-model-path'] = path
        elif has_call('getBase'):
            args = first_args('getBase') or []
            key = self.resolve_arg(args[0], chain, m.params) if args else None
            path = self.resolve_arg(args[1], chain, m.params) if len(args) > 1 else None
            r = self.models.item_ref(model_class, path, 'read') if (model_class and path) else None
            methods, kind = ['get'], 'getItem'
            response = json_resp({'type': 'object', 'properties': {key: {'$ref': r}}} if key and r
                                 else {'type': 'object'},
                                 'Item content; called without uuid returns a new item with default values')
            if path:
                op['x-opnsense-model-path'] = path
        elif has_call('delBase'):
            methods, kind = ['post'], 'delItem'
            response = json_resp(ref('DeleteResult'))
        elif has_call('toggleBase'):
            methods, kind = ['post'], 'toggleItem'
            response = json_resp(ref('ToggleResult'))

        # ---- special outputs ---------------------------------------------------
        if has_call('configdStream'):
            ct = 'text/event-stream' if 'text/event-stream' in src_all else 'application/json'
            response = {'description': 'Streamed output', 'content': {ct: {'schema': {'type': 'string'}}}}
        elif has_call('exportCsv') or "text/csv" in src_all:
            response = {'description': 'CSV export', 'content': {'text/csv': {'schema': {'type': 'string'}}}}
        elif 'application/octet-stream' in src_all or 'Content-Disposition' in src_all:
            response = {'description': 'File download', 'content': {
                'application/octet-stream': {'schema': {'type': 'string', 'format': 'binary'}}}}

        # ---- method detection for custom actions -----------------------------------
        if methods is None:
            post_markers = r'request->isPost\(\)|request->getPost\(|request->hasPost\(|->save\(|' \
                           r'validateAndSave\(|throwReadOnly\(|importCsv\(|->serializeToConfig\('
            if re.search(post_markers, code_all):
                methods = ['post']
            else:
                methods = ['get']
            if re.search(r'request->isGet\(\)', code_all) and 'post' in methods and \
                    not re.search(r'request->isPost\(\)', code_all):
                methods = ['get']

        # ---- request keys --------------------------------------------------------
        keys = self.request_keys(bodies)
        grid_keys = {'current', 'rowCount', 'searchPhrase', 'sort'}
        for k, how in sorted(keys.items()):
            if kind == 'search' and k in grid_keys:
                continue
            if body_schema and k in body_schema.get('properties', {}):
                continue
            if kind in ('set', 'addItem', 'setItem'):
                continue
            extra_body[k] = {}
            if how & {'get', 'getQuery', 'has', 'hasQuery'}:
                query.append(k)

        # ---- build path variants for optional trailing parameters ----------------
        params = [p for p in m.params if not p[2]]
        required_n = 0
        for p in params:
            if p[1]:
                break
            required_n += 1
        variants = list(range(required_n, len(params) + 1))
        for nvar in variants:
            pp = params[:nvar]
            url = base + ''.join('/{%s}' % p[0] for p in pp)
            entry = paths.setdefault(url, {})
            for http in methods:
                o = dict(op)
                suffix = '' if nvar == len(params) else '_' + str(nvar)
                o['operationId'] = '_'.join([module_url, ctrl_url, action_url]) + suffix + \
                    ('' if len(methods) == 1 else '_' + http)
                plist = [{'name': p[0], 'in': 'path', 'required': True,
                          'schema': {'type': 'string', 'format': 'uuid'} if p[0] in ('uuid', 'uuids') and nvar
                          else {'type': 'string'},
                          'description': 'Comma separated list of uuids' if p[0] == 'uuids' else None}
                         for p in pp]
                plist = [{k: v for k, v in p.items() if v is not None} for p in plist]
                if [p for p in plist if p['name'] == 'uuids']:
                    for p in plist:
                        if p['name'] == 'uuids':
                            p['schema'] = {'type': 'string'}
                if http == 'get':
                    q = self.grid_query() if kind == 'search' else []
                    q += [{'name': k, 'in': 'query', 'schema': {}} for k in sorted(set(query) | set(extra_body))
                          if k not in [x['name'] for x in q]]
                    plist += q
                else:
                    if kind == 'search':
                        rb = self.grid_body(extra={k: {} for k in extra_body})
                    elif body_schema is not None:
                        bs = dict(body_schema)
                        if extra_body:
                            bs = {'type': 'object', 'allOf': [body_schema], 'properties': {k: {} for k in extra_body}}
                        rb = {'content': {'application/json': {'schema': bs}}}
                    elif extra_body:
                        rb = {'content': {'application/json': {'schema': {
                            'type': 'object', 'properties': {k: {} for k in extra_body}}}}}
                    else:
                        rb = None
                    if rb:
                        rb['required'] = kind in ('set', 'addItem', 'setItem')
                        o['requestBody'] = rb
                if plist:
                    o['parameters'] = plist
                o['responses'] = {'200': response, **COMMON_RESPONSES}
                entry[http] = o
                self.stats['operations'] += 1


def shared_components():
    return {
        'OptionList': {
            'type': 'object',
            'description': 'Selectable options keyed by option value; selected options have selected=1',
            'additionalProperties': {
                'type': 'object',
                'properties': {
                    'value': {'type': 'string', 'description': 'Option description'},
                    'selected': {'type': 'integer', 'enum': [0, 1]},
                },
                'additionalProperties': True,
            },
        },
        'Validations': {
            'type': 'object',
            'description': 'Validation messages keyed by field path (e.g. "alias.name")',
            'additionalProperties': {'oneOf': [{'type': 'string'}, {'type': 'array', 'items': {'type': 'string'}}]},
        },
        'SaveResult': {
            'type': 'object',
            'properties': {
                'result': {'type': 'string', 'enum': ['saved', 'failed']},
                'validations': ref('Validations'),
            },
        },
        'AddResult': {
            'type': 'object',
            'properties': {
                'result': {'type': 'string', 'enum': ['saved', 'failed']},
                'uuid': {'type': 'string', 'format': 'uuid'},
                'validations': ref('Validations'),
            },
        },
        'DeleteResult': {
            'type': 'object',
            'properties': {'result': {'type': 'string', 'enum': ['deleted', 'not found', 'failed']}},
        },
        'ToggleResult': {
            'type': 'object',
            'properties': {
                'result': {'type': 'string', 'enum': ['Enabled', 'Disabled', 'failed']},
                'changed': {'type': 'boolean'},
            },
        },
        'SearchResult': {
            'type': 'object',
            'description': 'Bootgrid compatible search result',
            'properties': {
                'total': {'type': 'integer'},
                'rowCount': {'type': 'integer'},
                'current': {'type': 'integer'},
                'rows': {'type': 'array', 'items': {'type': 'object'}},
            },
        },
        'ServiceStatus': {
            'type': 'object',
            'properties': {
                'status': {'type': 'string', 'enum': ['running', 'stopped', 'disabled', 'unknown']},
                'widget': {'type': 'object', 'additionalProperties': {'type': 'string'}},
            },
        },
        'ServiceActionResult': {
            'type': 'object',
            'properties': {'response': {'description': 'configd output (empty when not POSTed)'}},
        },
        'ReconfigureResult': {
            'type': 'object',
            'properties': {
                'status': {'type': 'string', 'enum': ['ok', 'failed']},
                'status_msg': {'type': 'string'},
            },
        },
        'Error': {
            'type': 'object',
            'properties': {'status': {'type': 'integer'}, 'message': {'type': 'string'}},
        },
    }


def main():
    root, out = sys.argv[1], sys.argv[2]
    a = Analyzer(root)
    paths, tags = a.build()
    rev = ''
    try:
        import subprocess
        rev = subprocess.check_output(['git', '-C', root, 'rev-parse', 'HEAD'], text=True).strip()
    except Exception:
        pass
    comps = shared_components()
    comps.update(dict(sorted(a.components.items())))
    spec = {
        'openapi': '3.1.0',
        'info': {
            'title': 'OPNsense Core API',
            'version': rev[:12] or 'unknown',
            'description': (
                'OpenAPI definition of the OPNsense core MVC API, i.e. the JSON API the web GUI uses to talk to '
                'the backend. Generated by tools/opnsense-openapi/generate.py from opnsense/core'
                + (f' commit {rev}' if rev else '') + '.\n\n'
                'Only MVC/API controllers are covered; legacy static PHP pages (src/www/*.php) have no API '
                'and are out of scope. Plugins (os-*) are not included.\n\n'
                'Conventions:\n'
                '- Routing: `/api/<module>/<controller>/<action>[/<param>...]` (snake_case).\n'
                '- Request bodies may be sent as `application/json` or `application/x-www-form-urlencoded`.\n'
                '- Model values are strings; booleans are "0"/"1". Option fields read back as an '
                '`OptionList` object and are written as a (comma separated) string.\n'
                '- Search endpoints accept GET (query) or POST (bootgrid body).\n'
                '- Mutating endpoints return HTTP 200 with `result`/`validations` on validation failure.\n'
                '- Request/response details for custom actions are derived heuristically from source; '
                'untyped properties (`{}`) mean the type could not be inferred.'
            ),
            'license': {'name': 'BSD-2-Clause', 'identifier': 'BSD-2-Clause'},
        },
        'servers': [{'url': 'https://{host}/api', 'variables': {'host': {'default': 'opnsense.localdomain'}}}],
        'security': [{'apiKey': []}, {'session': [], 'csrf': []}],
        'tags': tags,
        'paths': dict(sorted(paths.items())),
        'components': {
            'securitySchemes': {
                'apiKey': {'type': 'http', 'scheme': 'basic',
                           'description': 'API key as username, API secret as password'},
                'session': {'type': 'apiKey', 'in': 'cookie', 'name': 'PHPSESSID',
                            'description': 'GUI session cookie'},
                'csrf': {'type': 'apiKey', 'in': 'header', 'name': 'X-CSRFToken',
                         'description': 'Required with session auth for POST/PUT/DELETE'},
            },
            'responses': {
                'Unauthorized': {'description': 'Authentication failed',
                                 'content': {'application/json': {'schema': ref('Error')}}},
                'Forbidden': {'description': 'Not permitted by ACL or missing CSRF token',
                              'content': {'application/json': {'schema': ref('Error')}}},
            },
            'schemas': comps,
        },
    }

    class Dumper(yaml.SafeDumper):
        def ignore_aliases(self, data):
            return True

    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    with open(out, 'w') as f:
        yaml.dump(spec, f, Dumper=Dumper, sort_keys=False, allow_unicode=True, width=120)
    print(a.stats, 'schemas:', len(comps), file=sys.stderr)


if __name__ == '__main__':
    main()
