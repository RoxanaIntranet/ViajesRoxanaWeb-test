<?php

namespace App\Services;

/**
 * Deja el texto de la autorización en un HTML corto y siempre igual.
 *
 * El padre, la vista previa y el PDF leen esa copia. No se aceptan color,
 * tamaño libre ni imágenes: con eso se podría esconder una frase. La negrita,
 * la cursiva, el subrayado y dos títulos sí quedan, porque se ven igual en
 * pantalla y en el comprobante.
 */
class AutorizacionTexto
{
    private const BLOQUE = [
        'p' => 'p',
        'div' => 'p',
        'h1' => 'h2',
        'h2' => 'h2',
        'h3' => 'h3',
        'h4' => 'h3',
        'h5' => 'h3',
        'h6' => 'h3',
        'blockquote' => 'p',
    ];

    private const INLINE = [
        'strong' => 'strong',
        'b' => 'strong',
        'em' => 'em',
        'i' => 'em',
        'u' => 'u',
    ];

    public static function canonical(string $entrada): string
    {
        $entrada = self::sinControles(trim($entrada));

        if ($entrada === '') {
            return '';
        }

        // Un texto enorme no se interpreta: la validación lo rechaza.
        if (strlen($entrada) > 60000) {
            return $entrada;
        }

        if (! self::pareceHtml($entrada)) {
            return self::desdePlano($entrada);
        }

        $raiz = self::raiz($entrada);
        self::quitarPeligros($raiz);

        return self::render(self::bloquesDe($raiz));
    }

    public static function htmlParaMostrar(string $detalle): string
    {
        $html = self::canonical($detalle);

        if ($html === '' || ! self::esSeguro($html)) {
            $plano = trim(strip_tags($detalle));

            return $plano === '' ? '' : '<p>'.e(self::sinControles($plano)).'</p>';
        }

        return $html;
    }

    public static function plano(string $detalle): string
    {
        $html = self::canonical($detalle);

        if ($html === '' || ! self::esSeguro($html)) {
            return trim(self::sinControles(strip_tags($detalle)));
        }

        $html = preg_replace('/<br>/', "\n", $html) ?? $html;
        $html = preg_replace('/<li>/', '• ', $html) ?? $html;
        $html = preg_replace('/<\/(p|h2|h3|li|ul|ol)>/', "\n", $html) ?? $html;
        $texto = html_entity_decode(strip_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $texto = preg_replace("/[ \t]+\n/u", "\n", $texto) ?? $texto;
        $texto = preg_replace("/\n{3,}/u", "\n\n", $texto) ?? $texto;

        return trim($texto);
    }

    private static function pareceHtml(string $texto): bool
    {
        return (bool) preg_match('/<\/?[a-z][^>]*>/i', $texto);
    }

    private static function desdePlano(string $texto): string
    {
        $bloques = [];

        foreach (preg_split("/\r\n|\n|\r/", $texto) ?: [] as $linea) {
            $linea = trim(self::sinControles($linea));

            if ($linea === '') {
                continue;
            }

            $bloques[] = ['tipo' => 'p', 'partes' => [['t' => 'texto', 'v' => $linea]]];
        }

        return self::render($bloques);
    }

    private static function esSeguro(string $html): bool
    {
        return ! preg_match('/<(?!\/?(?:p|br|strong|em|u|h2|h3|ul|ol|li)\b)[^>]*>/i', $html);
    }

    private static function sinControles(string $texto): string
    {
        $texto = str_replace(["\u{00A0}", "\u{202F}"], ' ', $texto);
        $texto = preg_replace('/[\x{200B}-\x{200D}\x{FEFF}\x{2060}]/u', '', $texto) ?? $texto;

        return preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $texto) ?? $texto;
    }

    private static function raiz(string $html): \DOMElement
    {
        $documento = new \DOMDocument('1.0', 'UTF-8');
        $errores = libxml_use_internal_errors(true);
        $documento->loadHTML(
            '<?xml encoding="UTF-8"?><html><body><div id="raiz">'.$html.'</div></body></html>',
            LIBXML_NOERROR | LIBXML_NOWARNING
        );
        libxml_clear_errors();
        libxml_use_internal_errors($errores);

        $encontrada = (new \DOMXPath($documento))->query('//*[@id="raiz"]')->item(0);

        if ($encontrada instanceof \DOMElement) {
            return $encontrada;
        }

        return $documento->createElement('div');
    }

    private static function quitarPeligros(\DOMNode $nodo): void
    {
        foreach (iterator_to_array($nodo->childNodes) as $hijo) {
            if (! $hijo instanceof \DOMElement) {
                continue;
            }

            $tag = strtolower($hijo->tagName);

            if (in_array($tag, ['script', 'style', 'iframe', 'object', 'embed', 'template', 'noscript', 'svg', 'math', 'img', 'video', 'audio', 'link', 'meta'], true)) {
                $hijo->parentNode?->removeChild($hijo);

                continue;
            }

            self::quitarPeligros($hijo);
        }
    }

    /**
     * @return list<array<string, mixed>>
     */
    private static function bloquesDe(\DOMNode $nodo): array
    {
        $bloques = [];
        $sueltas = [];

        $volcar = function () use (&$bloques, &$sueltas): void {
            $partes = self::depurarPartes($sueltas);
            $sueltas = [];

            if ($partes !== []) {
                $bloques[] = ['tipo' => 'p', 'partes' => $partes];
            }
        };

        foreach ($nodo->childNodes as $hijo) {
            if ($hijo instanceof \DOMElement) {
                $tag = strtolower($hijo->tagName);

                if ($tag === 'ul' || $tag === 'ol' || isset(self::BLOQUE[$tag])) {
                    $volcar();
                    array_push($bloques, ...self::bloquesDeElemento($hijo));

                    continue;
                }
            }

            $sueltas = array_merge($sueltas, self::partesDeNodo($hijo));
        }

        $volcar();

        return $bloques;
    }

    /**
     * @return list<array<string, mixed>>
     */
    private static function bloquesDeElemento(\DOMElement $elemento): array
    {
        $tag = strtolower($elemento->tagName);

        if ($tag === 'ul' || $tag === 'ol') {
            $items = [];

            foreach ($elemento->childNodes as $hijo) {
                if (! $hijo instanceof \DOMElement) {
                    continue;
                }

                $partes = self::depurarPartes(self::partesDeContenido($hijo));

                if ($partes !== []) {
                    $items[] = $partes;
                }
            }

            return $items === [] ? [] : [['tipo' => $tag, 'items' => $items]];
        }

        $tipo = self::BLOQUE[$tag] ?? 'p';
        $bloques = [];
        $partes = [];

        $volcar = function () use (&$bloques, &$partes, $tipo): void {
            $limpias = self::depurarPartes($partes);
            $partes = [];

            if ($limpias !== []) {
                $bloques[] = ['tipo' => $tipo, 'partes' => $limpias];
            }
        };

        foreach ($elemento->childNodes as $hijo) {
            if ($hijo instanceof \DOMElement) {
                $hijoTag = strtolower($hijo->tagName);

                if ($hijoTag === 'ul' || $hijoTag === 'ol' || isset(self::BLOQUE[$hijoTag])) {
                    $volcar();
                    array_push($bloques, ...self::bloquesDeElemento($hijo));

                    continue;
                }
            }

            $partes = array_merge($partes, self::partesDeNodo($hijo));
        }

        $volcar();

        return $bloques;
    }

    /**
     * @return list<array<string, mixed>>
     */
    private static function partesDeNodo(\DOMNode $nodo): array
    {
        if ($nodo instanceof \DOMText) {
            $partes = [];
            self::agregarTexto($partes, $nodo->textContent);

            return $partes;
        }

        if (! $nodo instanceof \DOMElement) {
            return [];
        }

        return self::partesDeContenido($nodo);
    }

    /**
     * @return list<array<string, mixed>>
     */
    private static function partesDeContenido(\DOMNode $nodo): array
    {
        if ($nodo instanceof \DOMText) {
            $partes = [];
            self::agregarTexto($partes, $nodo->textContent);

            return $partes;
        }

        if (! $nodo instanceof \DOMElement) {
            return [];
        }

        $tag = strtolower($nodo->tagName);

        if ($tag === 'br') {
            return [['t' => 'br']];
        }

        if (isset(self::INLINE[$tag])) {
            $internas = self::depurarPartes(self::hijosInline($nodo));

            return $internas === [] ? [] : [['t' => self::INLINE[$tag], 'partes' => $internas]];
        }

        return self::hijosInline($nodo);
    }

    /**
     * @return list<array<string, mixed>>
     */
    private static function hijosInline(\DOMNode $nodo): array
    {
        $partes = [];

        foreach ($nodo->childNodes as $hijo) {
            $partes = array_merge($partes, self::partesDeContenido($hijo));
        }

        return $partes;
    }

    /**
     * @param  list<array<string, mixed>>  $partes
     */
    private static function agregarTexto(array &$partes, string $texto): void
    {
        $texto = self::sinControles($texto);
        $texto = preg_replace('/\s+/u', ' ', $texto) ?? '';

        if ($texto === '') {
            return;
        }

        if ($texto === ' ') {
            if ($partes !== [] && ($partes[array_key_last($partes)]['t'] ?? '') !== 'br') {
                $partes[] = ['t' => 'texto', 'v' => ' '];
            }

            return;
        }

        $partes[] = ['t' => 'texto', 'v' => $texto];
    }

    /**
     * @param  list<array<string, mixed>>  $partes
     * @return list<array<string, mixed>>
     */
    private static function depurarPartes(array $partes): array
    {
        $limpias = [];

        foreach ($partes as $parte) {
            if (($parte['t'] ?? '') === 'texto') {
                if (($parte['v'] ?? '') === '') {
                    continue;
                }

                $anterior = $limpias[array_key_last($limpias)] ?? null;

                if ($anterior && $anterior['t'] === 'texto') {
                    $limpias[array_key_last($limpias)]['v'] .= $parte['v'];

                    continue;
                }
            }

            if (($parte['t'] ?? '') === 'br' && $limpias !== [] && ($limpias[array_key_last($limpias)]['t'] ?? '') === 'br') {
                continue;
            }

            if (in_array($parte['t'] ?? '', ['strong', 'em', 'u'], true)) {
                $parte['partes'] = self::depurarPartes($parte['partes'] ?? []);

                if ($parte['partes'] === []) {
                    continue;
                }
            }

            $limpias[] = $parte;
        }

        while ($limpias !== [] && self::esBordeVacio($limpias[0])) {
            array_shift($limpias);
        }

        while ($limpias !== [] && self::esBordeVacio($limpias[array_key_last($limpias)])) {
            array_pop($limpias);
        }

        if ($limpias !== [] && $limpias[0]['t'] === 'texto') {
            $limpias[0]['v'] = ltrim($limpias[0]['v']);

            if ($limpias[0]['v'] === '') {
                array_shift($limpias);
            }
        }

        if ($limpias !== [] && $limpias[array_key_last($limpias)]['t'] === 'texto') {
            $ultimo = array_key_last($limpias);
            $limpias[$ultimo]['v'] = rtrim($limpias[$ultimo]['v']);

            if ($limpias[$ultimo]['v'] === '') {
                array_pop($limpias);
            }
        }

        return $limpias;
    }

    /**
     * @param  array<string, mixed>  $parte
     */
    private static function esBordeVacio(array $parte): bool
    {
        return $parte['t'] === 'br' || ($parte['t'] === 'texto' && trim($parte['v']) === '');
    }

    /**
     * @param  list<array<string, mixed>>  $bloques
     */
    private static function render(array $bloques): string
    {
        $html = '';

        foreach ($bloques as $bloque) {
            if ($bloque['tipo'] === 'ul' || $bloque['tipo'] === 'ol') {
                $html .= '<'.$bloque['tipo'].'>';

                foreach ($bloque['items'] as $item) {
                    $html .= '<li>'.self::renderPartes($item).'</li>';
                }

                $html .= '</'.$bloque['tipo'].'>';

                continue;
            }

            $html .= '<'.$bloque['tipo'].'>'.self::renderPartes($bloque['partes']).'</'.$bloque['tipo'].'>';
        }

        return $html;
    }

    /**
     * @param  list<array<string, mixed>>  $partes
     */
    private static function renderPartes(array $partes): string
    {
        $html = '';

        foreach ($partes as $parte) {
            if ($parte['t'] === 'texto') {
                $html .= e($parte['v']);

                continue;
            }

            if ($parte['t'] === 'br') {
                $html .= '<br>';

                continue;
            }

            $html .= '<'.$parte['t'].'>'.self::renderPartes($parte['partes']).'</'.$parte['t'].'>';
        }

        return $html;
    }
}
