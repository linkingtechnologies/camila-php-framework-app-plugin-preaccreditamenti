<?php

if (isset($_REQUEST['cat']) && is_scalar($_REQUEST['cat'])) {
    $cat = filter_var($_REQUEST['cat'], FILTER_VALIDATE_INT);

    switch ($cat) {

        case 2:
            header('Location: index.php?dashboard=resource-manager');
            exit;

    }
}

$camilaWT  = new CamilaWorkTable();
$camilaWT->db = $_CAMILA['db'];

$eSheet = $camilaWT->getWorktableSheetId('EVENTI');

$camilaUI->openBox();

//$camilaUI->insertWarning('Lavori in corso per migliorare la sezione DB RISORSE. Contattare il referente segreteria CMP di zona per supporto sull\'utilizzo della nuova interfaccia.');

// administrators only: the pre-accreditation page, opened to create an event
if ((new CamilaAuth())->isAdmin()) {
	$camilaUI->insertHtml('<div class="has-text-centered" style="margin-bottom: 1rem;">
      <a href="?dashboard=pre-accreditations-manager&new=1" class="button is-primary is-small">
        <span class="icon">
          <i class="ri-add-line"></i>
        </span>
        <span>Nuovo evento</span>
      </a>
    </div>');
}

$today = date('Y-m-d');
$query = 'SELECT Id, ${Eventi.Nome}, ${Eventi.Data Inizio}, ${Eventi.Data Fine}, ${Eventi.Descrizione}, ${Eventi.Stato Preaccreditamento} FROM ${Eventi} WHERE ${Eventi.Stato Preaccreditamento}=\'Aperto\' OR (${Eventi.Stato Preaccreditamento}=\'Chiuso\' AND ${Eventi.Data Fine} >= \'' . $today . '\') ORDER BY ${Eventi.Data Inizio} DESC';
$result = $camilaWT->startExecuteQuery($query);
$events = [];
$eCount = 0;
while (!$result->EOF) {
	$eCount++;
	$f = $result->fields;

	$events[] =	[
		'start' => (new DateTime($f[2]))->format(camila_get_locale_date_adodb_format()),
		'end' => (new DateTime($f[3]))->format(camila_get_locale_date_adodb_format()),
		'label' => $f[1],
		'description' => $f[4],
		'buttons' => array_values(array_filter([
			$f[5] === 'Aperto' ? ['label' => 'Preaccreditamento', 'url' => '?dashboard=pre-accreditations-manager&custom='.$f[0], 'class' => 'is-small is-primary'] : null,
			['label' => 'Riepilogo e stampa mod. preaccreditamento', 'url' => '?dashboard=pre-accreditations-summary&custom='.$f[0], 'class' => 'is-small is-info']
		]))
	];

	$result->MoveNext();
}

if ($eCount>0) {
	$camilaUI->addTimelineSection($events, 'ri-calendar-check-line');
} else {
	$camilaUI->insertText('Al momento non ci sono preaccreditamenti aperti.');
}


    $html = '<div class="has-text-centered" style="margin-top: 2rem;">
      <a href="?dashboard=expired-events" class="button is-link is-small">
        <span class="icon">
          <i class="ri-archive-line"></i>
        </span>
        <span>Archivio preaccreditamenti</span>
      </a>
    </div>';
	
$camilaUI->insertHtml($html);
$camilaUI->closeBox();
?>