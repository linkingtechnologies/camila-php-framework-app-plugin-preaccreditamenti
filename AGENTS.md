# AGENTS.md — preaccreditamenti plugin

What one must know to change this plugin. What it is: [README.md](README.md).

**Read first**, in the framework repository:

* [plugin SPA guidelines](https://github.com/linkingtechnologies/camila-php-framework/blob/master/camila/specs/framework/plugin-spa-guidelines.md):
  files, mount, entry points, views, state, data, visibility, errors, texts, interface, specs, guides,
  security, testing
* [WorkTableClient](https://github.com/linkingtechnologies/camila-php-framework/blob/master/camila/specs/api/worktable-client.md)

Below is only what is specific to this plugin.

Tests: [tests/README.md](tests/README.md).

## Pages

| Dashboard | Kind | What | Spec |
|---|---|---|---|
| `home` | PHP | events open for pre-accreditation, and closed ones not yet over | — |
| `pre-accreditations-manager` | SPA, 2 steps, `?custom=<event id>` | pre-accredit one organization's volunteers, vehicles and materials, by shift and service | [`specs/pre-accreditations-manager/`](specs/pre-accreditations-manager/) |
| `pre-accreditations-summary` | SPA, `?custom=<event id>` | counts by shift, service and organization; printing of the form | [`specs/pre-accreditations-summary/`](specs/pre-accreditations-summary/) |
| `pre-accreditations-documents`, `event`, `event-by-service`, `event-by-overnight-stay` | PHP | documents and lists of an event | — |
| `expired-events` | PHP | events no longer open | — |
| `resource-manager` | SPA | permanent registry of volunteers, vehicles, materials, organizations | [`specs/resource-manager/`](specs/resource-manager/) |
| `help` | PHP | version, links | — |
| `config` | PHP, administrators | the pages of the `worktable` plugin (data, integrations, system), from its `wt_sections()`: none is written by hand; a new section has to be added to `$wtSections` | — |

Event status is `Stato Preaccreditamento` of the sheet `EVENTI`: the home offers pre-accreditation only for
`Aperto`.

Wiring: `<id>.inc.php` mounts the SPA, `dashboard-<id>.inc.php` requires it, `conf/menu.xml` lists the id in
the `<pages>` of its tab. User guides are in Italian; check them with `php docs/check-guides.php`. Specs are
in Italian.

## Data

| API table | What |
|---|---|
| `eventi` | events, with their shifts (`turni`) |
| `volontari-evento`, `mezzi-evento`, `materiali-evento` | resources pre-accredited for an event |
| `db-volontari`, `db-mezzi`, `db-materiali`, `db-organizzazioni` | permanent registry |
| `trasferimenti-risorse` | register of resources moved between organizations |

**Visibility.** The three event sheets and `DB VOLONTARI` have the group code column (`VG`). `DB MEZZI`,
`DB MATERIALI`, `DB ORGANIZZAZIONI`, `EVENTI` and `TRASFERIMENTI RISORSE` do not: group users see all their
records. This is as intended for vehicles and materials.

## Code shared with segreteria-campo

These files are the same as in
[segreteria-campo](https://github.com/linkingtechnologies/camila-php-framework-app-plugin-segreteria-campo):

* `app-boot.js`, `no-pull-refresh.js`, `app.css`, `guide-links.js`
* `views/shared/*`
* `app-resource-manager.js`, `views/resource-manager/*`, except its user guide (`guide.it.md`)

Changes are made there and copied here; after changing one side, compare the two. `guide.php` and
`docs/check-guides.php` differ slightly. For the behavior of this code (shared modules, session errors, data
conventions) see that plugin's
[AGENTS.md](https://github.com/linkingtechnologies/camila-php-framework-app-plugin-segreteria-campo/blob/main/AGENTS.md).
Its field pages and endpoints do not exist here.
