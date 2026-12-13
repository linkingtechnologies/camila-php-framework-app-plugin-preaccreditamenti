<?php

$camilaUI = new CamilaUserInterface();
$dir = __DIR__;
$pluginName = basename($dir);

$camilaWT = new CamilaWorkTable();
$camilaWT->db = $_CAMILA['db'];
$eSheet = $camilaWT->getWorktableSheetId('EVENTI');

$eventId = $_GET['custom'] ?? null;
$printBaseUrl = null;

if ($eventId) {
    $arr = ['camilakey_id' => $eventId];
    $printBaseUrl = 'cf_worktable' . $eSheet . '.php'
        . '?camila_update=' . urlencode(serialize($arr))
        . '&camila_token=' . camila_token(serialize($arr));
}

echo '<script>window.CAMILA_PRINT_BASE_URL = ' . json_encode($printBaseUrl) . ';</script>';

$camilaUI->mountMiniApp($pluginName, '/app-pre-accreditations-summary.js', '/app.css');
?>
