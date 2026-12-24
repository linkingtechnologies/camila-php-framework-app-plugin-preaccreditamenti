<?php
PHP_SAPI === 'cli' || exit;

test('install: every sheet definition is installed', function (TestApp $app) {
    $files = glob(PA_PLUGIN . '/tables/xls/it/*.xlsx');
    check(count($files) > 5, 'no sheet definition found');
    foreach ($files as $file) {
        pa_sheet($app, preg_replace('/^\d+_/', '', basename($file, '.xlsx')));
    }
});

test('install: every example workbook is imported', function (TestApp $app) {
    $script = "{$app->dir}/import-example.php";
    file_put_contents($script, <<<'CODE'
<?php
require __DIR__ . '/../../tests/lib/bootstrap.php';
$_CAMILA['worktable_configurator_force_lang'] = 'it';
$configurator = new configurator();
$configurator->db = $_CAMILA['db'];
echo "\nRESULT ", json_encode($configurator->importXlsData($argv[1], $argv[2], basename($argv[2]))), "\n";
CODE);
    $files = glob(PA_PLUGIN . '/examples/it/*.xlsx');
    check(count($files) > 3, 'no example found');
    foreach ($files as $file) {
        $sheet = pa_sheet($app, explode('_', basename($file))[0]);
        list($code, $output) = $app->php($script, array((string) $sheet, $file));
        check($code === 0 && preg_match('/^RESULT (.*)$/m', $output, $match) === 1,
            'the import of ' . basename($file) . " did not run:\n" . substr($output, -600));
        $result = json_decode($match[1], true);
        same(0, $result['failed'], basename($file) . ': rows refused');
        check($result['imported'] > 0, basename($file) . ': nothing imported');
    }
});
