# Design — resource-manager

**Pulsante dashboard:** "Gestione risorse"
**Icona:** `ri-database-2-line`

## 1. Struttura

SPA a 2 step (wizard). Back del browser intercettato con `lockBrowserBack()`.

```
Step 1 — Lista
  [Tab: Volontari | Mezzi | Materiali]
  [Filtro org (select) | Filtro colonna (text) | Pulsante Nuovo]
  [Tabella con paginazione server-side]
  [Paginazione: ← pagina / tot →]

Step 2 — Create / Edit
  [Testata: "Nuovo volontario" | "Modifica mezzi"]
  [Form campi specifici per tab]
  [Bottoni: Salva (disabled se !dirty) | Annulla]
```

## 2. State shape

```js
// app-resource-manager.js (globale tra step)
step:              Number          // 1 | 2
activeTab:         "volontari" | "mezzi" | "materiali"
loading:           Boolean
error:             Any | null

// cache master usata da step 2 come catalogo
master:            { volontari: [], mezzi: [], materiali: [] }

// step 1 (per tab)
page:              Number          // pagina corrente (1-based)
pageSize:          Number          // default 10
total:             Number          // totale record server-side
rows:              Array           // record pagina corrente
selectedOrgByTab:  { volontari: "", mezzi: "", materiali: "" }  // filtro org per tab
columnFilter:      String          // filtro colonna testo (cs)
sortField:         String | null
sortDir:           "asc" | "desc"
permsCache:        { volontari: {}, mezzi: {}, materiali: {} }  // create/update/delete
orgOptions:        Array<String>   // da distinct (per select)

// step 2
editTab:           "volontari" | "mezzi" | "materiali"
editId:            String | null   // null → create; stringa → update
editMode:          "create" | "edit"
formData:          Object          // valori form correnti
originalData:      Object          // valori al mount (per isDirty)
saving:            Boolean
errorStep2:        String | null
```

## 3. Tabelle e campi

| Tabella | Operazioni | Campi principali |
|---|---|---|
| `db-volontari` | list, read, create, update, remove, distinct, permissions | `codice-fiscale`, `cognome`, `nome`, `codice-organizzazione`, `organizzazione`, `provincia`, `data-nascita`, `luogo-nascita`, `cellulare`, `email`, `note` |
| `db-mezzi` | list, read, create, update, remove, distinct, permissions | `targa`, `categoria`, `tipologia`, `codice-organizzazione`, `organizzazione`, `marca`, `modello`, `note` |
| `db-materiali` | list, read, create, update, remove, distinct, sequence, permissions | `id-materiale`, `codice-inventario`, `categoria`, `tipologia`, `codice-organizzazione`, `organizzazione`, `descrizione`, `note` |

## 4. RM_CONFIG (step 2)

Per ogni tab è definita una configurazione del form:

```js
const RM_CONFIG = {
  volontari: {
    table:    "db-volontari",
    keyField: "codice-fiscale",
    fields: [
      "codice-fiscale", "cognome", "nome",
      "codice-organizzazione", "organizzazione", "provincia",
      "data-nascita", "luogo-nascita",
      "cellulare", "email", "note",
    ],
    normalize: (data) => { /* trim, uppercase CF, ... */ },
  },
  mezzi: {
    table:    "db-mezzi",
    keyField: "targa",
    fields: [
      "targa", "categoria", "tipologia",
      "marca", "modello",
      "codice-organizzazione", "organizzazione", "provincia",
      "note",
    ],
    normalize: (data) => { /* uppercase targa */ },
  },
  materiali: {
    table:    "db-materiali",
    keyField: "id-materiale",
    fields: [
      "id-materiale", "codice-inventario",
      "categoria", "tipologia",
      "codice-organizzazione", "organizzazione", "provincia",
      "descrizione", "note",
    ],
    normalize: (data) => { /* trim */ },
  },
};
```

## 5. Logica

### 5.1 Paginazione server-side (step 1)

```js
const res = await client.table(tab).list({
  filters: buildFilters(),      // org (eq) + colonna (cs)
  sort:    sortField ? [{ field: sortField, dir: sortDir }] : [],
  page:    page,
  size:    pageSize,
});
// res.total → totale record; res.records → pagina corrente
```

Al cambio di tab la pagina torna a 1. Al cambio di filtro la pagina torna a 1.

### 5.2 Filtro org (step 1)

Select popolata da `client.table(tab).distinct("codice-organizzazione", "organizzazione")`. Genera filtro `eq` su `codice-organizzazione`.

### 5.3 Filtro colonna (step 1)

Input testo. Genera filtro `cs` (contains) sul campo colonna selezionato (da select secondario). Debounce di 300 ms prima di chiamare il server.

### 5.4 Permessi per tab

```js
async function ensurePermissions(tab) {
  if (permsCache[tab]) return;
  permsCache[tab] = await client.table(RM_CONFIG[tab].table).permissions();
}
```

Chiamata al cambio di tab e prima di mostrare pulsanti Nuovo/Modifica/Elimina.

### 5.5 isDirty() (step 2)

```js
function isDirty() {
  return JSON.stringify(formData) !== JSON.stringify(originalData);
}
```

Il pulsante Salva ha `disabled={!isDirty()}`. Serve a prevenire chiamate API inutili.

### 5.6 Dipendenza categoria → tipologia (mezzi e materiali)

Il campo `tipologia` è una select filtrata in base al valore di `categoria`. Le opzioni disponibili sono hard-coded in `RM_CONFIG` o caricate da un catalogo.

### 5.7 Campo marca (mezzi)

La lista marche viene caricata da un file di testo esterno `mezzi-marche.txt` (una marca per riga). Include l'opzione speciale **"Altra marca…"** che mostra un input testo libero.

### 5.8 Campo id-materiale (materiali — create)

In modalità create, `id-materiale` viene pre-popolato con il prossimo valore da `client.table("db-materiali").sequence("id-materiale")`. Il campo rimane editabile.

### 5.9 reconcileOrgFromCatalog()

Quando l'operatore cambia `codice-organizzazione`, la funzione cerca il codice nel master `orgOptions` e auto-compila `organizzazione` e `provincia` dal record trovato. Evita incoerenze nel catalogo org.

### 5.10 Eliminazione

```js
async function doDelete(tab, id) {
  if (!window.confirm("Eliminare questo record?")) return;
  await client.table(RM_CONFIG[tab].table).remove(id);
  await loadPage();  // ricarica pagina corrente
}
```

## 6. Componenti UI

### 6.1 Step 1 — Toolbar

```
[Select organizzazione]  [Select campo] [Input filtro]  [Nuovo ▸]
```

"Nuovo" è visibile solo se `permsCache[tab].create === true`.

### 6.2 Step 1 — Tabella

`is-fullwidth is-striped is-hoverable is-size-7`. Intestazioni cliccabili per sort (freccia `↑`/`↓`/`↕`).

**Volontari:** CF | Cognome | Nome | Organizzazione | Prov | Cellulare | Azioni  
**Mezzi:** Targa | Categoria | Tipologia | Marca | Organizzazione | Prov | Azioni  
**Materiali:** ID | Cod. Inv. | Categoria | Tipologia | Organizzazione | Prov | Azioni

Colonna Azioni: pulsante `is-info is-light is-small` (Modifica, matita) e `is-danger is-light is-small` (Elimina), visibili solo se il permesso corrispondente è `true`.

**Doppio click su riga:** se `perms.canUpdate`, equivale a cliccare Modifica (`startEdit`). Il cursore della riga diventa `pointer` come indicazione visiva quando il permesso è presente.

### 6.3 Step 1 — Paginazione

Bulma `pagination`:
```
← Precedente   [1] 2 3 … 10   Successiva →
```
Mostra `page / ceil(total/pageSize)`.

### 6.4 Step 2 — Form

Titolo `title is-6` + sottotitolo `subtitle is-7`. Tutti i controlli usano la variante compatta Bulma: `label is-small`, `input is-small`, `select is-small`. Layout a flex-wrap con colonne da `1 1 18rem`.

**Campi speciali:**
- Data nascita → `<input type="date" class="input is-small">`
- Organizzazione/provincia → auto-fill da `reconcileOrgFromCatalog()`
- Marca (mezzi) → select con "Altra…" + input condizionale
- ID materiale (create) → pre-fill da `sequence()`, editabile

### 6.5 Step 2 — Pulsanti

```
[Annulla]    [Salva  (disabled se !dirty)]
```

## 7. WorkTableClient

```js
// step 1 — lista paginata con filtri e sort
const res = await client.table("db-volontari").list({
  filters: [ client.filter("codice-organizzazione", "eq", org),
             client.filter("cognome", "cs", searchText) ],
  sort:    [{ field: "cognome", dir: "asc" }],
  page:    2,
  size:    10,
});

// step 1 — org options
const orgs = await client.table("db-volontari").distinct("codice-organizzazione", "organizzazione");

// step 1 — permessi
const perms = await client.table("db-volontari").permissions();

// step 2 — read per edit
const rec = await client.table("db-volontari").read(id);

// step 2 — sequence per id-materiale
const nextId = await client.table("db-materiali").sequence("id-materiale");

// step 2 — create / update / remove
await client.table("db-volontari").create({ data: formData });
await client.table("db-volontari").update(editId, { data: formData });
await client.table("db-volontari").remove(editId);
```

## 8. File

| File | Ruolo |
|---|---|
| `app-resource-manager.js` | Entry point: init, stato globale, goTo(), lockBrowserBack() |
| `views/resource-manager/step1.js` | Lista paginata server-side: filtri, sort, permessi, delete |
| `views/resource-manager/step2.js` | Form create/edit: RM_CONFIG, isDirty(), reconcileOrgFromCatalog(), sequence |
| `resource-manager.inc.php` | Mount PHP via `mountMiniApp()` |
| `dashboard-resource-manager.inc.php` | Alias dashboard (require del file sopra) |
