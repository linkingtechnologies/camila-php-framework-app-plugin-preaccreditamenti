<?php
PHP_SAPI === 'cli' || exit;

// The pages as the server sends them. What the applications draw afterwards is in browser.php.

test('pages: every page opens, and only after signing in', function (TestApp $app) {
    pa_add_resources($app);
    $event = pa_add_event($app, 'Page Event');
    pa_add($app, 'volontari-evento', array('evento' => 'Page Event', 'organizzazione' => 'GRUPPO DI PROVA',
        'cognome' => 'ROSSI', 'nome' => 'ANNA', 'turno' => 'SABATO', 'servizio' => 'OPERATORE RADIO',
        'pernottamento' => 'SI'));

    $dashboards = array();
    foreach (glob(PA_PLUGIN . '/dashboard-*.inc.php') as $file) {
        $dashboards[] = substr(basename($file, '.inc.php'), strlen('dashboard-'));
    }
    check(count($dashboards) > 8, 'no page found');

    $users = array('admin1' => $app->login('admin1'), 'oper1' => $app->login('oper1'));
    foreach ($dashboards as $name) {
        foreach ($users as $user => $client) {
            $response = $client->get("index.php?dashboard=$name&custom=$event");
            same(200, $response->status, "$name, $user");
            check(!$response->isLoginForm(), "$name asks $user to sign in");
            // the "Configurazione" tab is for administrators (conf/menu.xml)
            same($name === 'config' && $user === 'oper1', str_contains($response->body, 'Dashboard not found'),
                "$name refused to $user");
            check(preg_match('/<b>(Warning|Notice|Deprecated)<\/b>:(.{0,200})/s', $response->body, $m) === 0,
                "$name shows $user a PHP error: " . trim(strip_tags($m[2] ?? '')));
        }
        check($app->visitor()->get("index.php?dashboard=$name&custom=$event")->isLoginForm(), "$name opens without signing in");
    }
    foreach (array('event-by-service', 'event-by-overnight-stay') as $name) {
        check(str_contains($users['admin1']->get("index.php?dashboard=$name&custom=$event")->body, 'GRUPPO DI PROVA'),
            "$name does not list the accredited volunteer");
    }
});

test('pages: the home offers the open events, the archive keeps the past ones', function (TestApp $app) {
    $open = pa_add_event($app, 'Open Event');
    $closed = pa_add_event($app, 'Closed Coming Event', 'Chiuso');
    pa_add_event($app, 'Suspended Event', 'Sospeso');
    pa_add_event($app, 'Closed Past Event', 'Chiuso', -20, -19);

    $home = html_entity_decode($app->login('admin1')->get('index.php?dashboard=home')->body);
    check(str_contains($home, 'Open Event') && str_contains($home, 'Closed Coming Event'), 'events missing');
    check(!str_contains($home, 'Suspended Event') && !str_contains($home, 'Closed Past Event'), 'events that should not be there');
    check(str_contains($home, "pre-accreditations-manager&custom=$open"), 'no pre-accreditation for the open event');
    check(!str_contains($home, "pre-accreditations-manager&custom=$closed"), 'pre-accreditation for a closed event');
    check(str_contains($home, "pre-accreditations-summary&custom=$closed"), 'no summary for the closed event');
    check(str_contains($home, 'pre-accreditations-manager&new=1'), 'an administrator cannot create an event');

    $home = html_entity_decode($app->login('oper1')->get('index.php?dashboard=home')->body);
    check(str_contains($home, 'Open Event'), 'an operator does not see the open event');
    check(!str_contains($home, 'pre-accreditations-manager&new=1'), 'an operator is offered to create an event');

    $archive = $app->login('admin1')->get('index.php?dashboard=expired-events')->body;
    check(str_contains($archive, 'Closed Past Event'), 'the past event is not in the archive');
});

test('pages: the configuration page leads to the pages of the worktable sections', function (TestApp $app) {
    check(is_file("{$app->dir}/plugins/worktable/nav.inc.php"),
        'the worktable plugin is not installed: run the tests with --with=<its folder>');
    $admin = $app->login('admin1');
    $body = $admin->get('index.php?dashboard=config')->body;
    $pages = array('worktable-explorer', 'import-wizard', 'backup', 'endpoints', 'mcp-checker', 'tools',
        'server-info', 'config');
    foreach ($pages as $page) {
        check(str_contains($body, "?dashboard=worktable--$page\""), "no button for $page");
        $response = $admin->get("index.php?dashboard=worktable--$page");
        same(200, $response->status, $page);
        check(!str_contains($response->body, 'Dashboard not found'), "$page is not found");
        check(preg_match('/<b>(Warning|Notice|Deprecated)<\/b>:(.{0,200})/s', $response->body, $m) === 0,
            "$page shows a PHP error: " . trim(strip_tags($m[2] ?? '')));
    }
    check(!str_contains($body, 'worktable--help'), 'the help of worktable is there too');
});
