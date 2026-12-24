<?php
PHP_SAPI === 'cli' || exit;

// The accreditation form of an event, as its "Moduli" page prints it.

/* The text of a PDF made with the DejaVu fonts: two bytes a character. */
function pa_pdf_text(string $pdf): string
{
    $text = '';
    preg_match_all('/stream\r?\n(.*?)\r?\nendstream/s', $pdf, $streams);
    foreach ($streams[1] as $stream) {
        $content = @gzuncompress($stream);
        if ($content === false) {
            continue;
        }
        preg_match_all('/\(((?:\\\\.|[^\\\\)])*)\)\s*Tj/s', $content, $strings);
        foreach ($strings[1] as $string) {
            $bytes = preg_replace_callback('/\\\\(.)/s', function ($m) {
                return array('n' => "\n", 'r' => "\r", 't' => "\t")[$m[1]] ?? $m[1];
            }, $string);
            foreach (str_split($bytes, 2) as $glyph) {
                $code = unpack('n', str_pad($glyph, 2, "\0"))[1] + 29;
                $text .= $code < 127 ? chr($code) : '?';
            }
            $text .= "\n";
        }
    }
    return $text;
}

test('pdf: the accreditation form of an event, with the codes the field camp computes', function (TestApp $app) {
    $event = pa_add_event($app, 'Form Event');
    foreach (array('SABATO' => 'GRUPPO DI SABATO', 'DOMENICA' => 'GRUPPO DI DOMENICA') as $shift => $organization) {
        pa_add($app, 'volontari-evento', array('evento' => 'Form Event', 'organizzazione' => $organization,
            'cognome' => 'ROSSI', 'nome' => 'ANNA', 'turno' => $shift, 'servizio' => 'OPERATORE RADIO'));
    }
    $script = "{$app->dir}/codes.php";
    file_put_contents($script, "<?php\nrequire __DIR__ . '/../../tests/lib/bootstrap.php';\n"
        . "echo \"\\nRESULT \", json_encode(array(CamilaCode::numeric('GRUPPO DI SABATO', 'organization'),"
        . " CamilaCode::numeric('GRUPPO DI DOMENICA', 'organization'))), \"\\n\";\n");
    list(, $output) = $app->php($script);
    check(preg_match('/^RESULT (.*)$/m', $output, $match) === 1, $output);
    list($saturday, $sunday) = json_decode($match[1], true);

    $admin = $app->login('admin1');
    $documents = $admin->get("index.php?dashboard=pre-accreditations-documents&custom=$event")->body;
    preg_match_all('/href=["\'](cf_worktable[^"\']*camila_xml2pdf[^"\']*)["\']/', $documents, $links);
    // all the shifts together, then one form for each shift
    same(3, count($links[1]), 'the forms of the "Moduli" page');

    $forms = array();
    foreach ($links[1] as $link) {
        $link = html_entity_decode($link);
        preg_match('/<option[^>]*value=["\']([^"\']*?\.xml)["\']/i', $admin->get($link)->body, $option);
        check(isset($option[1]), 'no template offered');
        $response = $admin->post($link, array('camila_xml2pdf' => html_entity_decode($option[1], ENT_QUOTES)));
        check(str_starts_with($response->body, '%PDF'), 'not a PDF: ' . substr(trim(strip_tags($response->body)), 0, 200));
        $text = pa_pdf_text($response->body);
        $forms[] = array(str_contains($text, $saturday), str_contains($text, $sunday));
    }
    same(array(array(true, true), array(true, false), array(false, true)), $forms,
        'which organization codes are printed: all shifts, the first, the second');
});
