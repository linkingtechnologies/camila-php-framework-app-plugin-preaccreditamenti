<?php
PHP_SAPI === 'cli' || exit;

// The single page applications, in a real browser: their logic is JavaScript, which the
// other tests do not run. Needs Node, "npm ci" in tests/browser, and Edge or Chrome.

const PA_BROWSER = PA_PLUGIN . '/tests/browser';

/* Runs a script of tests/browser against the test application: what it prints after "RESULT ". */
function pa_browser(TestApp $app, string $script, array $input): array
{
    $input += array('base' => $app->url(''), 'password' => TestApp::PASSWORD);
    // the installer only sets up Bulma, the framework's test settings ask for Bootstrap
    $settings = "{$app->dir}/var/1270014001.inc.php";
    $original = file_get_contents($settings);
    file_put_contents($settings, str_replace("'bootstrap3'", "'bulma'", $original));

    $process = proc_open(
        array('node', PA_BROWSER . "/$script"),
        array(1 => array('pipe', 'w'), 2 => array('redirect', 1)),
        $pipes,
        PA_BROWSER,
        array('BROWSER_TEST' => json_encode($input)) + getenv()
    );
    $output = stream_get_contents($pipes[1]);
    $exit = proc_close($process);
    file_put_contents($settings, $original);
    check($exit === 0 && preg_match('/^RESULT (.*)$/m', $output, $match) === 1,
        "$script failed:\n" . substr($output, 0, 1500));
    return json_decode($match[1], true);
}

exec('node --version 2>&1', $paNode, $paNoNode);
if ($paNoNode !== 0 || !is_dir(PA_BROWSER . '/node_modules/playwright-core')) {
    if (!getenv('CI')) {
        echo "Browser tests NOT run: they need Node and \"npm ci\" in tests/browser.\n";
        return;
    }
    test('browser: the tools for the tests are installed', function () {
        check(false, 'Node or tests/browser/node_modules is missing');
    });
    return;
}

test('browser: every page starts without errors', function (TestApp $app) {
    pa_add_resources($app);
    $event = pa_add_event($app, 'Browser Event');
    $pages = array();
    foreach (glob(PA_PLUGIN . '/dashboard-*.inc.php') as $file) {
        $name = substr(basename($file, '.inc.php'), strlen('dashboard-'));
        $pages[$name] = "index.php?dashboard=$name&custom=$event";
    }
    // the menu opens these without an event
    foreach (array('home', 'resource-manager', 'config') as $name) {
        $pages[$name] = "index.php?dashboard=$name";
    }
    foreach (array('admin1', 'oper1') as $user) {
        $errors = array_filter(pa_browser($app, 'pages.js', array('user' => $user, 'pages' => $pages)));
        same(array(), $errors, "pages with errors for $user");
        unset($pages['config']); // for administrators only
    }
});

test('browser: resources are pre-accredited for an event, and taken away again', function (TestApp $app) {
    pa_add_resources($app);
    $event = pa_add_event($app, 'Wizard Event');

    $xlsx = "{$app->dir}/summary.xlsx";
    $r = pa_browser($app, 'wizard.js', array('event' => $event, 'accredit' => true, 'xlsx' => $xlsx));
    same(array(), $r['problems'], 'errors in the browser');
    check(preg_match('/^riepilogo-Wizard-Event_\d{4}-\d{2}-\d{2}\.xlsx$/', $r['file']) === 1, "file name: {$r['file']}");
    $zip = new ZipArchive();
    check($zip->open($xlsx) === true, 'the export of the summary is not a zip');
    // the texts and the numbers of the cells, in order; an empty cell is not written
    preg_match_all('~(?:<t xml:space="preserve">|<v>)([^<]*)<~', $zip->getFromName('xl/worksheets/sheet1.xml'), $cells);
    $zip->close();
    same(array('Organizzazione', 'Codice', 'Prov', 'Vol', 'Mezzi', 'Mat', 'GRUPPO DI PROVA', 'ORG9001', '1', '1', '1'),
        $cells[1], 'the cells of the export');
    foreach (array('volontari-evento' => array('codice-fiscale', 'RSSNNA80A41F205X'),
        'mezzi-evento' => array('targa', 'PR001VA'),
        'materiali-evento' => array('id-materiale', 'MAT-1')) as $sheet => list($key, $value)) {
        $rows = array_map(function ($row) use ($key) {
            return array($row['evento'], $row['organizzazione'], $row[$key], $row['turno'], $row['servizio']);
        }, pa_records($app, $sheet));
        same(array(array('Wizard Event', 'GRUPPO DI PROVA', $value, 'SABATO', 'OPERATORE RADIO')), $rows, $sheet);
    }
    check(str_contains($r['summary'], 'GRUPPO DI PROVA') && str_contains($r['summary'], '1 volontari')
        && str_contains($r['summary'], '1 mezzi') && str_contains($r['summary'], '1 materiali'), "the summary: {$r['summary']}");

    $r = pa_browser($app, 'wizard.js', array('event' => $event, 'accredit' => false));
    same(array(), $r['problems'], 'errors in the browser');
    foreach (array('volontari-evento', 'mezzi-evento', 'materiali-evento') as $sheet) {
        same(array(), pa_records($app, $sheet), "$sheet after taking the resources away");
    }
});

test('browser: an administrator creates an event', function (TestApp $app) {
    $r = pa_browser($app, 'new-event.js', array('name' => 'Created Event', 'start' => pa_day(10), 'end' => pa_day(11)));
    same(array(), $r['problems'], 'errors in the browser');
    $events = pa_records($app, 'eventi');
    same(1, count($events), 'events');
    same(array('Created Event', pa_day(10), pa_day(11), 'OPERATORE RADIO', 'SABATO'), array($events[0]['nome'],
        $events[0]['data-inizio'], $events[0]['data-fine'], $events[0]['servizi'], $events[0]['turni']), 'the new event');
});
