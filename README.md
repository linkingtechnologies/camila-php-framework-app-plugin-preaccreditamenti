# preaccreditamenti plugin

Pre-accreditation of volunteers, vehicles and materials for civil protection events, on the
[Camila PHP Framework](https://github.com/linkingtechnologies/camila-php-framework): organizations register
their resources for an event by shift and service, the coordinator sees the totals and prints the forms, and
keeps the permanent resource databases. The interface is in Italian.

## Install

Needs the [worktable plugin](https://github.com/linkingtechnologies/camila-php-framework-app-plugin-worktable)
for the example import. Copy this repository into `app/<app>/plugins/preaccreditamenti/`, then from
`app/<app>/`:

```
php cli.php init-plugin preaccreditamenti it
php cli.php generate-plugin-docs preaccreditamenti it
```

## Documentation

* Users: the page guides (`views/*/guide.it.md`, `docs/`).
* Developers: [AGENTS.md](AGENTS.md) and `specs/` (in Italian).
* Rules common to all plugins:
  [plugin SPA guidelines](https://github.com/linkingtechnologies/camila-php-framework/blob/master/camila/specs/framework/plugin-spa-guidelines.md).
