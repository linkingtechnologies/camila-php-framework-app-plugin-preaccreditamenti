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

$retUrl = './?dashboard=pre-accreditations-documents&custom='.$_REQUEST['custom'];

$turniCsv = array_values($r)[0];

$camilaUI->openBox();
$camilaUI->insertTitle(array_keys($r)[0], 'survey');
$camilaUI->insertSecondaryButton('?dashboard=pre-accreditations-manager&custom='.$_REQUEST['custom'], 'Torna al preaccreditamento', 'arrow-go-back');
$camilaUI->insertLineBreak();
$camilaUI->addGridSection(2, function ($colIndex) use ($retUrl, $turniCsv, $camilaUI, $r, $eSheet, $r1Sheet, $r2Sheet, $r3Sheet, $camilaWT) {
	switch ($colIndex) {
		case 0:
			$arr = [];
			$arr['camilakey_id'] = $_GET['custom'];
			$camilaUI->insertTitle('Moduli', 'article');
			$camilaUI->insertButton('cf_worktable'.$eSheet.'.php?camila_update=' . urlencode(serialize($arr)) . '&camila_token=' . camila_token(serialize($arr)) . '&camila_xml2pdf&returl='.urlencode($retUrl), 'Tutti i turni', 'article');

			if (isset ($turniCsv)) {
				$turni = array_filter(array_map('trim', explode(',', $turniCsv)), fn($v) => $v !== '');

				foreach ($turni as $t) {
					$u = 'cf_worktable'.$eSheet.'.php?camila_update=' . urlencode(serialize($arr)) . '&camila_token=' . camila_token(serialize($arr));
					$u.= '&camila_worktable_add_child_filter_1=' . urlencode(' AND ${VOLONTARI EVENTO.TURNO} = \''.$t.'\'');
					$u.= '&camila_worktable_add_child_filter_2=' . urlencode(' AND ${MEZZI EVENTO.TURNO} = \''.$t.'\'');
					$u.= '&camila_worktable_add_child_filter_3=' . urlencode(' AND ${MATERIALI EVENTO.TURNO} = \''.$t.'\'');
					$u.= '&camila_xml2pdf';
					$u.= '&returl='.urlencode($retUrl);
					$camilaUI->insertButton($u, 'Turno ' . $t, 'article');
				}
			}
			
			break;
		case 1:
			$arr = [];
			$arr['camilakey_id'] = $_GET['custom'];
			$camilaUI->insertTitle('Elenchi volontari', 'file-list');
			$uV = 'cf_worktable'.$r1Sheet.'.php?camila_w1f=_C_evento&camila_w1c=eq&camila_w1v='.urlencode(array_key_first($r));
			$camilaUI->insertButton($uV,'Volontari - Tutti i turni', 'file-list');
	
			if (isset ($turniCsv)) {
				$turni = array_filter(array_map('trim', explode(',', $turniCsv)), fn($v) => $v !== '');

				foreach ($turni as $t) {
					$col = $camilaWT->getWorktableSheetColumnName($r1Sheet,'TURNO');
					$u=$uV . '&camila_w2w=and&camila_w2f=_C_'.$col.'&camila_w2c=eq&camila_w2v='.urlencode($t);
					$camilaUI->insertButton($u, 'Volontari - ' . $t, 'article',false);
					$u2 = $u.'&camila_export=camila_xls&submit_button=Filtra+i+dati&camila_xls&returl='.urlencode($retUrl);
					$camilaUI->insertSecondaryButton($u2, 'Scarica', 'file-excel-2');
				}
			}
			
			break;
	}
});

$camilaUI->insertLineBreak();
$camilaUI->addGridSection(2, function ($colIndex) use ($retUrl, $turniCsv, $camilaUI, $r, $eSheet, $r1Sheet, $r2Sheet, $r3Sheet, $camilaWT) {
	switch ($colIndex) {
		case 0:
			$camilaUI->insertTitle('Altri elenchi', 'file-list');
			$camilaUI->insertButton('cf_worktable'.$r1Sheet.'.php?camila_w1f=_C_evento&camila_w1c=eq&camila_w1v='.urlencode(array_key_first($r)),'Elenco volontari', 'file-list');
			$camilaUI->insertButton('cf_worktable'.$r2Sheet.'.php?camila_w1f=_C_evento&camila_w1c=eq&camila_w1v='.urlencode(array_key_first($r)),'Elenco mezzi', 'file-list');
			$camilaUI->insertButton('cf_worktable'.$r3Sheet.'.php?camila_w1f=_C_evento&camila_w1c=eq&camila_w1v='.urlencode(array_key_first($r)),'Elenco materiali', 'file-list');		
			break;

		case 1:
			$camilaUI->insertTitle('Pivot', 'table');
			$camilaUI->insertButton('?dashboard=event-by-service&custom='.$_REQUEST['custom'],'Servizi', 'tools');
			$camilaUI->insertButton('?dashboard=event-by-overnight-stay&custom='.$_REQUEST['custom'],'Pernottamenti', 'moon');
			break;
	}
});



/*if ($_REQUEST['dashboard'] == 'event-by-service') {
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
	$report->process();
	$report->draw();
}*/

$_CAMILA['page']->camila_export_enabled = true;

$camilaUI->closeBox();


/** Make a safe backticked alias from the raw shift label */
/*function backtick_alias(string $label): string {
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
}*/

?>