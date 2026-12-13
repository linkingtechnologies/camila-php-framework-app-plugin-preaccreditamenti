<?php
$camilaWT  = new CamilaWorkTable();
$camilaWT->db = $_CAMILA['db'];

$eSheet = $camilaWT->getWorktableSheetId('EVENTI');
$r1Sheet = $camilaWT->getWorktableSheetId('VOLONTARI EVENTO');
$r2Sheet = $camilaWT->getWorktableSheetId('MEZZI EVENTO');
$r3Sheet = $camilaWT->getWorktableSheetId('MATERIALI EVENTO');

$camilaWT = new CamilaWorkTable();
$camilaWT->db = $_CAMILA['db'];

$sql = "SELECT \${EVENTI.NOME},\${EVENTI.TURNI} FROM \${EVENTI} WHERE Id = " . $_CAMILA['db']->qStr($_REQUEST['custom']);

$r = $camilaWT->queryWorktableDatabase($sql);

$turniCsv = array_values($r)[0];

$camilaUI->openBox();

$camilaUI->insertSecondaryButton('?dashboard=pre-accreditations-documents&custom='.$_REQUEST['custom'], 'Torna indietro', 'arrow-go-back');


if ($_REQUEST['dashboard'] == 'event-by-service') {
	$query = build_pivot_sql_1(array_key_first($r),$turniCsv);

	$table = '${VOLONTARI EVENTO}';
	$mapping = '';
	$title = 'Volontari preaccreditati per servizio';
	$report_fields  = 'v.id';
	$stmt = $query;
	$stmt = $camilaWT->parseWorktableSqlStatement($stmt);
	$report = new report($stmt, $title, 'organizzazione', '', $mapping);
	$report->canupdate = false;
	$report->candelete = false;
	$report->drawfilterbox = false;
	$report->drawapplytemplate = false;
	$report->rows = 100;
	$report->process();
	$report->draw();
} else if ($_REQUEST['dashboard'] == 'event-by-overnight-stay') {

	$query = build_pivot_sql_2(array_key_first($r),$turniCsv);

	$table = '${VOLONTARI EVENTO}';
	$mapping = '';
	$title = 'Pernottamenti';
	$report_fields  = 'v.id';
	$stmt = $query;
	$stmt = $camilaWT->parseWorktableSqlStatement($stmt);
	$report = new report($stmt, $title, 'organizzazione', '', $mapping);
	$report->canupdate = false;
	$report->candelete = false;
	$report->drawfilterbox = false;
	$report->drawapplytemplate = false;
	$report->rows = 100;
	$report->process();
	$report->draw();
}

$_CAMILA['page']->camila_export_enabled = true;

$camilaUI->closeBox();



/** Make a safe backticked alias from the raw shift label */
function backtick_alias(string $label): string {
  // Escape any backticks inside the label by doubling them, then wrap in backticks.
  $escaped = str_replace('`', '``', $label);
  return '`' . $escaped . '`';
}

function build_pivot_sql_1(string $eventName, $turniCsv): string {
  global $_CAMILA;
  $select = '';
  if (isset ($turniCsv)) {
	  $turni = array_filter(array_map('trim', explode(',', $turniCsv)), fn($v) => $v !== '');
	  if (empty($turni)) {
		throw new InvalidArgumentException('No valid shifts found in CSV string.');
	  }

	  $caseCols = [];
	  foreach ($turni as $t) {
		$lit = $_CAMILA['db']->qStr($t);          // safe string literal for SQL (e.g., 'VEN 10 OTT')
		$alias = backtick_alias($t);       // exact shift name as column alias, backticked
		$caseCols[] = "MAX(CASE WHEN \${VOLONTARI EVENTO.TURNO} = $lit THEN \${VOLONTARI EVENTO.SERVIZIO} ELSE '' END) AS $alias";
	  }

	  $select = ','.implode(",\n  ", $caseCols);
  }

  $fields = "\${VOLONTARI EVENTO.ORGANIZZAZIONE},\${VOLONTARI EVENTO.CODICE FISCALE},\${VOLONTARI EVENTO.COGNOME},\${VOLONTARI EVENTO.NOME}";
  $orderBy = "\${VOLONTARI EVENTO.ORGANIZZAZIONE},\${VOLONTARI EVENTO.COGNOME},\${VOLONTARI EVENTO.NOME}";

  $sql = "SELECT {$fields}";
  $sql .= "{$select} FROM \${VOLONTARI EVENTO} ";
  $sql .= " WHERE \${VOLONTARI EVENTO.EVENTO}=" . $_CAMILA['db']->qStr($eventName);
  $sql .= " GROUP BY {$fields} ";

  return $sql;
}

function build_pivot_sql_2(string $eventName, $turniCsv): string {
  global $_CAMILA;
  $select = '';
  if (isset ($turniCsv)) {
	  $turni = array_filter(array_map('trim', explode(',', $turniCsv)), fn($v) => $v !== '');
	  if (empty($turni)) {
		throw new InvalidArgumentException('No valid shifts found in CSV string.');
	  }

	  $caseCols = [];
	  foreach ($turni as $t) {
		$lit = $_CAMILA['db']->qStr($t);          // safe string literal for SQL (e.g., 'VEN 10 OTT')
		$alias = backtick_alias($t);       // exact shift name as column alias, backticked
		$caseCols[] = "MAX(CASE WHEN \${VOLONTARI EVENTO.TURNO} = $lit THEN \${VOLONTARI EVENTO.PERNOTTAMENTO} ELSE '' END) AS $alias";
	  }

	  $select = ','.implode(",\n  ", $caseCols);
  }

  $fields = "\${VOLONTARI EVENTO.ORGANIZZAZIONE},\${VOLONTARI EVENTO.CODICE FISCALE},\${VOLONTARI EVENTO.COGNOME},\${VOLONTARI EVENTO.NOME}";
  $orderBy = "\${VOLONTARI EVENTO.ORGANIZZAZIONE},\${VOLONTARI EVENTO.COGNOME},\${VOLONTARI EVENTO.NOME}";

  $sql = "SELECT {$fields}";
  $sql .= "{$select} FROM \${VOLONTARI EVENTO} ";
  $sql .= " WHERE \${VOLONTARI EVENTO.EVENTO}=" . $_CAMILA['db']->qStr($eventName);
  $sql .= " GROUP BY {$fields} ";

  return $sql;
}

?>