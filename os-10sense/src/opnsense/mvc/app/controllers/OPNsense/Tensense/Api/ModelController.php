<?php

namespace OPNsense\Tensense\Api;

use OPNsense\Base\ApiControllerBase;
use OPNsense\Base\ApiMutableModelControllerBase;
use OPNsense\Base\FieldTypes\BaseField;
use OPNsense\Core\ACL;
use OPNsense\Core\Type;

/**
 * Checks a record as core's `set_*` / `add_*` would, without saving it.
 *
 *     POST /api/tensense/model/validate/<module>/<controller>/<path>[/<uuid>]
 *     { "<post field>": { …the body the set or add endpoint takes… } }
 *
 * e.g. `validate/firewall/filter/rules.rule/<uuid>` with `{"rule": {…}}`.
 * A path that is one node, with no uuid, checks the settings that `set` takes
 * under it (`validate/syslog/settings/general` with `{"general": {…}}`); so does
 * the controller's own model name for a model that is that node (`trust`).
 * It uses the target controller's own model and `validate()`, the code
 * `setBase` / `addBase` run, so the messages are the firewall's own: its XML
 * rules, its field classes, the option lists of its configuration and its
 * model's `performValidation()`. Validation that lives in a controller action
 * rather than in the model still only shows when saving.
 *
 * Answers `{"result": "ok"}` or `{"result": "failed", "validations": {…}}`,
 * keyed as the set endpoint keys them (`rule.source_port`).
 */
class ModelController extends ApiControllerBase
{
    public function validateAction($module = null, $controller = null, $path = null, $uuid = null)
    {
        $body = $this->request->getPost();
        if (
            !$this->request->isPost() || empty($module) || empty($controller) || empty($path) ||
            !is_array($body) || count($body) !== 1 || !is_array(reset($body))
        ) {
            return ['result' => 'failed'];
        }
        $field = (string)key($body);

        $class = $this->controllerClass($module, $controller);
        if ($class === null) {
            $this->response->setStatusCode(404, 'Not Found');
            return ['status' => 404, 'message' => 'Not Found'];
        }
        // Who may not save the record through the target controller may not check it either.
        $acl = new ACL();
        $allowed = false;
        foreach ($this->saveUrls($class, $module, $controller, $path, $uuid) as $url) {
            $allowed = $allowed || $acl->isPageAccessible($this->getUserName(), $url);
        }
        if (!$allowed) {
            $this->response->setStatusCode(403, 'Forbidden');
            return ['status' => 403, 'message' => 'Forbidden'];
        }

        $target = new $class();
        $model = $this->invoke($target, 'getModel');
        $node = $uuid !== null ? $model->getNodeByReference("$path.$uuid") : null;
        $whole = false;
        if ($node === null) {
            $list = $model->getNodeByReference($path);
            if ($uuid === null && !$list instanceof BaseField && $path === $this->modelName($class)) {
                // A controller whose model is the one node, as `set` takes it (`trust`, `hasync`).
                $node = $model;
                $whole = true;
            } elseif (!$list instanceof BaseField || ($uuid !== null && !Type::isUUID($uuid))) {
                return ['result' => 'failed'];
            } elseif ($list->isArrayType()) {
                // A new record, as add (no uuid) or set's upsert (an unknown uuid) make it.
                $node = $list->Add();
                if ($uuid !== null) {
                    $node->setAttributeValue('uuid', $uuid);
                }
            } elseif ($uuid === null && $list->isContainer()) {
                // A single node of the model, as `set` takes it (`syslog.general`).
                $node = $list;
            } else {
                return ['result' => 'failed'];
            }
        }
        $node->setNodes($body[$field]);
        // As setBase (the whole model) or addBase (what changed) validate.
        $result = $this->invoke($target, 'validate', $whole ? null : $node, $field, $uuid !== null);
        $result['result'] = empty($result['validations']) ? 'ok' : 'failed';
        return $result;
    }

    /**
     * The API controller a route names, found as core's router finds it:
     * snake_case to CamelCase, the module's directory matched without case.
     */
    private function controllerClass(string $module, string $controller): ?string
    {
        $camel = fn(string $part) => str_replace('_', '', ucwords($part, '_'));
        $name = $camel($controller) . 'Controller';
        $root = dirname(__DIR__, 3);
        foreach (glob("$root/*/*", GLOB_ONLYDIR) as $dir) {
            if (strcasecmp(basename($dir), $camel($module)) === 0 && is_file("$dir/Api/$name.php")) {
                $class = basename(dirname($dir)) . '\\' . basename($dir) . '\\Api\\' . $name;
                return is_subclass_of($class, ApiMutableModelControllerBase::class) ? $class : null;
            }
        }
        return null;
    }

    /**
     * The URLs that save a record at `$path`: the target controller's actions
     * whose `setBase` (editing, with the uuid) or `addBase` (adding) name the
     * path, as their source shows, e.g. `/api/unbound/settings/set_host_override/<uuid>`
     * for `hosts.host`. A privilege may grant those and not the settings-wide
     * `set` (Unbound's host overrides), which is the fallback when no action
     * names the path.
     */
    private function saveUrls(string $class, string $module, string $controller, string $path, ?string $uuid): array
    {
        $base = $uuid !== null ? 'setBase' : 'addBase';
        $pattern = '/' . $base . '\(\s*[\'"][^\'"]*[\'"]\s*,\s*[\'"]' . preg_quote($path, '/') . '[\'"]/';
        $urls = [];
        foreach ((new \ReflectionClass($class))->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if (!preg_match('/^(\w+)Action$/', $method->getName(), $match) || $method->getFileName() === false) {
                continue;
            }
            $lines = file($method->getFileName());
            $start = $method->getStartLine() - 1;
            $source = implode('', array_slice($lines, $start, $method->getEndLine() - $start));
            if (preg_match($pattern, $source)) {
                $action = strtolower(preg_replace('/(?<!^)[A-Z]/', '_$0', $match[1]));
                $urls[] = "/api/$module/$controller/$action" . ($uuid !== null ? "/$uuid" : '');
            }
        }
        return $urls ?: ["/api/$module/$controller/set"];
    }

    /** The name the controller gives its model, the key `set` reads the body under. */
    private function modelName(string $class): string
    {
        return (new \ReflectionProperty($class, 'internalModelName'))->getValue();
    }

    /** Calls one of the target controller's protected methods. */
    private function invoke(object $target, string $method, ...$args)
    {
        return (new \ReflectionMethod($target, $method))->invoke($target, ...$args);
    }
}
