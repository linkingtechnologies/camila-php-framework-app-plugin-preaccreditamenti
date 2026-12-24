<?php
// What the test files of this plugin share. The runner is the framework's (tests/README.md).

PHP_SAPI === 'cli' || exit;

const PA_PLUGIN = __DIR__ . '/../..';

/* The id of a sheet, by its title. */
function pa_sheet(TestApp $app, string $title): int
{
    // the framework does not tell capitals apart in the names of sheets
    $quoted = SQLite3::escapeString(strtoupper($title));
    $rows = $app->sql('SELECT id FROM ' . $app->table('camila_worktables') . " WHERE upper(short_title)='$quoted'");
    check(count($rows) === 1, "no sheet named '$title'");
    return (int) $rows[0]['id'];
}

/* The rows of a sheet, by the name it has in the API. */
function pa_records(TestApp $app, string $sheet): array
{
    $response = $app->visitor()->api('GET', "records/$sheet?order=id&size=5000", null, 'token-admin1');
    same(200, $response->status, "$sheet: {$response->body}");
    return $response->json()['records'];
}

function pa_add(TestApp $app, string $sheet, array $fields): int
{
    $response = $app->visitor()->api('POST', "records/$sheet", $fields, 'token-admin1');
    same(200, $response->status, "$sheet: {$response->body}");
    return (int) $response->json();
}

/* A day counted from today, so that the tests do not grow old. */
function pa_day(int $from): string
{
    return date('Y-m-d', strtotime("$from days"));
}

/* An event with two shifts and two services: its id. */
function pa_add_event(TestApp $app, string $name, string $status = 'Aperto', int $start = 30, int $end = 31): int
{
    return pa_add($app, 'eventi', array('codice' => strtoupper(substr(md5($name), 0, 8)), 'nome' => $name,
        'data-inizio' => pa_day($start), 'data-fine' => pa_day($end), 'descrizione' => "About $name",
        'stato-preaccreditamento' => $status, 'servizi' => 'OPERATORE LOGISTICO,OPERATORE RADIO',
        'turni' => 'SABATO,DOMENICA'));
}

/* One organization with a volunteer, a vehicle and a piece of equipment in the registry. */
function pa_add_resources(TestApp $app): string
{
    $organization = 'GRUPPO DI PROVA';
    $owner = array('organizzazione' => $organization, 'codice-organizzazione' => 'ORG9001');
    pa_add($app, 'db-organizzazioni', array('nome' => $organization, 'codice' => 'ORG9001'));
    pa_add($app, 'db-volontari', $owner + array('cognome' => 'ROSSI', 'nome' => 'ANNA', 'codice-fiscale' => 'RSSNNA80A41F205X'));
    pa_add($app, 'db-mezzi', $owner + array('targa' => 'PR001VA', 'categoria' => 'AUTOMEZZO', 'marca' => 'MARCA'));
    pa_add($app, 'db-materiali', $owner + array('id-materiale' => 'MAT-1', 'categoria' => 'TENDA'));
    return $organization;
}
