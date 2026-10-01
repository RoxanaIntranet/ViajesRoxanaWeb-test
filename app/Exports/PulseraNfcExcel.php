<?php

namespace App\Exports;

use App\Models\PulseraNfc;
use Illuminate\Support\Collection;
use RuntimeException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use ZipArchive;

class PulseraNfcExcel
{
    /**
     * Todas las filas del filtro, no solo la página de 10.
     * Nro es el orden del archivo (1, 2, 3…), el mismo de la consulta.
     *
     * @param  Collection<int, PulseraNfc>  $pulseras
     */
    public static function download(
        Collection $pulseras,
        ?int $grupoId = null,
        ?int $subgrupoId = null
    ): BinaryFileResponse {
        $path = tempnam(sys_get_temp_dir(), 'fichas-nfc-');

        if ($path === false) {
            throw new RuntimeException('No se pudo crear el archivo Excel.');
        }

        // tempnam deja un archivo vacío; ZipArchive no lo abre como xlsx.
        unlink($path);

        $zip = new ZipArchive;

        if ($zip->open($path, ZipArchive::CREATE) !== true) {
            throw new RuntimeException('No se pudo crear el archivo Excel.');
        }

        $filas = self::filas($pulseras, $grupoId, $subgrupoId);

        $zip->addFromString('[Content_Types].xml', self::contentTypes());
        $zip->addFromString('_rels/.rels', self::rootRels());
        $zip->addFromString('xl/workbook.xml', self::workbook());
        $zip->addFromString('xl/_rels/workbook.xml.rels', self::workbookRels());
        $zip->addFromString('xl/styles.xml', self::styles());
        $zip->addFromString('xl/worksheets/sheet1.xml', self::sheet($filas));
        $zip->close();

        return response()->download(
            $path,
            'fichas-nfc-'.now()->format('Y-m-d').'.xlsx',
            ['Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
        )->deleteFileAfterSend(true);
    }

    /**
     * @param  Collection<int, PulseraNfc>  $pulseras
     * @return array<int, array<int, string>>
     */
    private static function filas(Collection $pulseras, ?int $grupoId, ?int $subgrupoId): array
    {
        $filas = [[
            'Nro',
            'Tipo',
            'Destinatario',
            'D.Identidad',
            'Grupo',
            'Subgrupo',
            'Estado',
            'Token',
            'Link de pulsera',
        ]];

        foreach ($pulseras->values() as $indice => $pulsera) {
            $viaje = $pulsera->grupoYSubgrupo($grupoId, $subgrupoId);
            $persona = self::persona($pulsera);

            $filas[] = [
                (string) ($indice + 1),
                (string) $pulsera->nombre,
                $persona['nombre'],
                $persona['documento'],
                $viaje['grupo'] ?? '',
                $viaje['subgrupo'] ?? '',
                PulseraNfc::ESTADOS[(int) $pulsera->estado] ?? '',
                (string) $pulsera->token,
                $pulsera->url_publica,
            ];
        }

        return $filas;
    }

    /**
     * Destinatario es el alumno de la ficha, no el tipo físico ni la etiqueta.
     *
     * @return array{nombre: string, documento: string}
     */
    private static function persona(PulseraNfc $pulsera): array
    {
        $alumno = $pulsera->hijo
            ?? $pulsera->participante
            ?? $pulsera->equipaje?->hijo;

        return [
            'nombre' => $alumno?->nombres ?? '',
            'documento' => $alumno?->doc_numero ?? '',
        ];
    }

    /**
     * @param  array<int, array<int, string>>  $filas
     */
    private static function sheet(array $filas): string
    {
        $rows = '';

        foreach ($filas as $rowIndex => $fila) {
            $numero = $rowIndex + 1;
            $celdas = '';

            foreach ($fila as $columnIndex => $valor) {
                $ref = self::columnLetter($columnIndex).$numero;
                $esEncabezado = $numero === 1;
                $estilo = $esEncabezado ? ' s="1"' : '';

                if (! $esEncabezado && $columnIndex === 0) {
                    $celdas .= '<c r="'.$ref.'"><v>'.(int) $valor.'</v></c>';

                    continue;
                }

                if (! $esEncabezado && $columnIndex === 8 && $valor !== '') {
                    $celdas .= '<c r="'.$ref.'" t="str">'.self::hyperlink($valor).'</c>';

                    continue;
                }

                $celdas .= '<c r="'.$ref.'" t="inlineStr"'.$estilo.'><is><t>'
                    .self::xml($valor)
                    .'</t></is></c>';
            }

            $rows .= '<row r="'.$numero.'">'.$celdas.'</row>';
        }

        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            .'<sheetData>'.$rows.'</sheetData>'
            .'</worksheet>';
    }

    private static function columnLetter(int $index): string
    {
        $letter = '';
        $index++;

        while ($index > 0) {
            $index--;
            $letter = chr(65 + ($index % 26)).$letter;
            $index = intdiv($index, 26);
        }

        return $letter;
    }

    private static function hyperlink(string $url): string
    {
        $formula = str_replace('"', '""', $url);
        $formula = str_replace(['&', '<', '>'], ['&amp;', '&lt;', '&gt;'], $formula);

        return '<f>HYPERLINK("'.$formula.'","'.$formula.'")</f><v>'.$formula.'</v>';
    }

    private static function xml(string $value): string
    {
        $value = preg_replace('/[^\x{9}\x{A}\x{D}\x{20}-\x{D7FF}\x{E000}-\x{FFFD}]/u', '', $value) ?? '';

        return htmlspecialchars($value, ENT_XML1 | ENT_QUOTES, 'UTF-8');
    }

    private static function contentTypes(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            .'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            .'<Default Extension="xml" ContentType="application/xml"/>'
            .'<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            .'<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            .'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
            .'</Types>';
    }

    private static function rootRels(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
            .'</Relationships>';
    }

    private static function workbook(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            .'<sheets><sheet name="Fichas NFC" sheetId="1" r:id="rId1"/></sheets>'
            .'</workbook>';
    }

    private static function workbookRels(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
            .'<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
            .'</Relationships>';
    }

    private static function styles(): string
    {
        return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            .'<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
            .'<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
            .'<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
            .'<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
            .'<cellXfs count="2">'
            .'<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
            .'<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
            .'</cellXfs>'
            .'</styleSheet>';
    }
}
