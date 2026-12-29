<?php
// Configuration (administrators only: the tab is marked <admin> in conf/menu.xml): the pages of
// the worktable plugin. They come from its own sections (wt_sections(), in its nav.inc.php), so
// that name, icon and address are the ones it gives and a page added there shows up here.

// section of worktable => icon of its title; its help is left out, this plugin has its own
$wtSections = array('data' => 'database-2', 'integrations' => 'plug', 'system' => 'hdd');

// the first box of the page sits against the tab bar (.spa-title-box in dashboard.css)
$_CAMILA['page']->add_raw(new HAW_raw(HAW_HTML, '<div class="box spa-title-box">'));

$wtNav = __DIR__ . '/../worktable/nav.inc.php';
if (is_file($wtNav)) {
    require_once $wtNav;
    $sections = wt_sections();
    foreach ($wtSections as $section => $icon) {
        if (empty($sections[$section])) {
            continue;
        }
        $camilaUI->insertTitle(camila_get_translation('menu.worktable.' . $section), $icon);
        $_CAMILA['page']->add_raw(new HAW_raw(HAW_HTML, '<div class="row columns is-multiline">'));
        foreach ($sections[$section] as $page) {
            $_CAMILA['page']->add_raw(new HAW_raw(HAW_HTML, '<div class="col-xs-12 col-md-4 column is-12-mobile is-4-desktop">'));
            $camilaUI->insertButton($page['url'], $page['label'], $page['icon']);
            $_CAMILA['page']->add_raw(new HAW_raw(HAW_HTML, '</div>'));
        }
        $_CAMILA['page']->add_raw(new HAW_raw(HAW_HTML, '</div><br/>'));
    }
}

$camilaUI->closeBox();
