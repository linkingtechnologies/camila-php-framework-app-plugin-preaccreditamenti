<?php
// Administrators only: the tab is marked <admin> in conf/menu.xml.

$camilaUI->openBox();
$camilaUI->insertTitle('Configurazione', 'wrench');

$_CAMILA['page']->add_raw(new HAW_raw(HAW_HTML, '<div class="row columns">'));
$_CAMILA['page']->add_raw(new HAW_raw(HAW_HTML, '<div class="col-xs-12 col-md-4 column is-12-mobile is-4-desktop">'));
$camilaUI->insertButton('?dashboard=worktable--import-wizard', 'Importa dati esempio','upload');
$_CAMILA['page']->add_raw(new HAW_raw(HAW_HTML, '</div>'));
$_CAMILA['page']->add_raw(new HAW_raw(HAW_HTML, '</div>'));

$camilaUI->closeBox();
