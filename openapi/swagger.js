// Local Swagger UI for openapi/opnsense-core.yaml. Run with: npm run swagger
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');
const ui = require('swagger-ui-dist').getAbsoluteFSPath();

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 8080);
const specFile = path.join(__dirname, '..', 'openapi', 'opnsense-core.yaml');

// The whole spec is too big for the browser, so it is served one tag (module) at a time.
// Parsed again only when the file changes, so a regenerated spec shows up on reload.
let cache;
function loadSpec() {
  const { mtimeMs } = fs.statSync(specFile);
  if (cache?.mtimeMs !== mtimeMs) {
    const spec = yaml.load(fs.readFileSync(specFile, 'utf8'));
    const tags = new Set();
    for (const item of Object.values(spec.paths)) {
      for (const op of Object.values(item)) op?.tags?.forEach((tag) => tags.add(tag));
    }
    cache = { mtimeMs, spec, tags: [...tags].sort((a, b) => a.localeCompare(b)) };
  }
  return cache;
}

// Copy of the spec holding only one tag's operations and the components they reference.
function specForTag(spec, tag) {
  const paths = {};
  for (const [route, item] of Object.entries(spec.paths)) {
    const kept = Object.entries(item).filter(([, value]) => !value.responses || value.tags?.includes(tag));
    if (kept.some(([, value]) => value.responses)) paths[route] = Object.fromEntries(kept);
  }

  const components = { securitySchemes: spec.components?.securitySchemes };
  const collect = (node) => {
    if (!node || typeof node !== 'object') return;
    if (typeof node.$ref === 'string') {
      const [, , section, name] = node.$ref.split('/');
      components[section] ??= {};
      if (!components[section][name]) {
        components[section][name] = spec.components[section][name];
        collect(components[section][name]);
      }
    }
    Object.values(node).forEach(collect);
  };
  collect(paths);

  return { ...spec, tags: spec.tags?.filter((t) => t.name === tag), paths, components };
}

const page = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>OPNsense Core API</title>
  <link rel="stylesheet" href="/swagger-ui.css">
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="/swagger-ui-bundle.js"></script>
  <script src="/swagger-ui-standalone-preset.js"></script>
  <script src="/init.js"></script>
</body>
</html>`;

// StandaloneLayout provides the module dropdown in the top bar.
// validatorUrl: null stops Swagger UI from calling the online validator.
const init = () => `SwaggerUIBundle({
  urls: ${JSON.stringify(loadSpec().tags.map((tag) => ({ name: tag, url: `/spec?tag=${encodeURIComponent(tag)}` })))},
  dom_id: '#swagger-ui',
  presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
  layout: 'StandaloneLayout',
  deepLinking: true,
  docExpansion: 'list',
  defaultModelsExpandDepth: -1,
  filter: false,
  validatorUrl: null,
});`;

const file = (type, name) => ({ type, file: name });
const routes = {
  '/': { type: 'text/html', body: page },
  '/init.js': { type: 'text/javascript', render: init },
  '/swagger-ui.css': file('text/css', path.join(ui, 'swagger-ui.css')),
  '/swagger-ui-bundle.js': file('text/javascript', path.join(ui, 'swagger-ui-bundle.js')),
  '/swagger-ui-standalone-preset.js': file('text/javascript', path.join(ui, 'swagger-ui-standalone-preset.js')),
  '/openapi.yaml': file('application/yaml', specFile),
};

http.createServer((req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  if (pathname === '/spec') {
    const { spec, tags } = loadSpec();
    const tag = searchParams.get('tag');
    if (tags.includes(tag)) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(specForTag(spec, tag)));
      return;
    }
  }
  if (!Object.hasOwn(routes, pathname)) {
    res.writeHead(404).end('Not found');
    return;
  }
  const route = routes[pathname];
  res.writeHead(200, { 'Content-Type': `${route.type}; charset=utf-8` });
  if (route.body || route.render) {
    res.end(route.body ?? route.render());
    return;
  }
  fs.createReadStream(route.file)
    .on('error', (err) => res.destroy(err))
    .pipe(res);
}).listen(port, host, () => {
  console.log(`Swagger UI: http://${host}:${port}`);
});
