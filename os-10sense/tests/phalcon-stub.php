<?php

/*
 * The parts of Phalcon that core still uses on the session path: ControllerRoot::setLang(),
 * called by doAuth(), builds a translator. The container has no Phalcon; this one
 * returns the text untranslated.
 */

namespace Phalcon\Translate;

class InterpolatorFactory
{
}

namespace Phalcon\Translate\Adapter;

class Gettext
{
    private string $locale;

    public function __construct($interpolator, array $options)
    {
        $this->locale = $options['locale'][0] ?? 'en_US.UTF-8';
    }

    public function getLocale(): string
    {
        return $this->locale;
    }

    public function _($translateKey, array $placeholders = []): string
    {
        return (string)$translateKey;
    }
}
