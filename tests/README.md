# Tests

The tests of this plugin. The runner is the framework's
([tests of the framework](https://github.com/linkingtechnologies/camila-php-framework/blob/master/tests/README.md)):
from the framework folder, with the plugin and `worktable` (whose pages the configuration one leads
to) next to it,

```
php tests/run.php --plugin=../camila-php-framework-app-plugin-preaccreditamenti --with=../camila-php-framework-app-plugin-worktable
```

It creates a throw-away application with this plugin installed and its sheets: installations and their
data are never touched. It needs PHP 8.3 or 8.4 with curl, sqlite3, pdo_sqlite, gd and zip.

## Browser tests

`cases/browser.php` drives a real browser with [playwright-core](https://playwright.dev/): Edge on
Windows, Chrome elsewhere (`BROWSER_CHANNEL` chooses another one). No browser is downloaded. They need
Node and, once:

```
npm ci --prefix tests/browser
```

Without Node or the package they are not run, and the runner says so; in CI (`CI` set) that is a
failure. The browser reaches the test server only.

`.github/workflows/tests.yml` runs them at every push and pull request, every night and by hand.

| File | What must stay true |
|---|---|
| `cases/install.php` | every sheet definition is installed; every example workbook is imported with no row refused |
| `cases/pages.php` | every page opens without PHP errors, for an administrator and for an operator, only after signing in; "Configurazione" is refused to an operator; the home offers pre-accreditation for open events only, the archive keeps the past ones; only an administrator is offered to create an event |
| `cases/pdf.php` | the accreditation form of an event is a PDF, for all shifts and for each one, with the organization codes the field camp computes (`CamilaCode`) |
| `cases/browser.php`, `browser/pages.js` | every page starts, for an administrator and for an operator, with no script error or unexpected failed request |
| `cases/browser.php`, `browser/wizard.js` | a volunteer, a vehicle and a piece of equipment are pre-accredited, show in the summary and in its Excel export, and are taken away again |
| `cases/browser.php`, `browser/new-event.js` | an administrator creates an event from the home |

`cases/00_helpers.php` holds what they share, `browser/lib.js` what the browser scripts share (the same
file as in segreteria-campo). A fixed bug deserves a test that fails without the fix.

## Not covered

Changing an existing event; the search and filters of the pre-accreditation, its extra fields and more than
one shift at a time; what an operator of a group sees and saves; the detail tab of the summary; the lists and
downloads of the "Moduli" page; the database of resources (`resource-manager`), whose code is the one of
segreteria-campo; MySQL and GrugletDB.
