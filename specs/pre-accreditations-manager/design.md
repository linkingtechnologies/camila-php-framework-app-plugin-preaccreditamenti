# Design — pre-accreditations-manager

**Pulsante dashboard:** "Preaccreditamenti"
**Icona:** `ri-calendar-check-line`

## 1. Struttura

SPA a 2 step (wizard). Il back del browser viene intercettato e forza un reload per evitare stati inconsistenti.

```
Step 1 — Consultazione accreditati (sola lettura)
  [Info evento]
  [Tab: Volontari | Mezzi | Materiali]
  [Filtri: Organizzazione | Turno+Servizio | Ricerca testo]
  [Tabella accreditati]
  [Pulsante "Modifica preaccreditamento" — solo se stato = "Aperto"]

Step 2 — Editor preaccreditamento per organizzazione
  [Testata: Org selezionata | Nome evento]
  [Tab: Volontari | Mezzi | Materiali]
  [Lista risorse con editor turni+servizio]
  [Campi extra (se abilitati dall'evento)]
  [Bottoni: Salva | Annulla]
```

## 2. State shape

```js
// app-pre-accreditations-manager.js (globale tra step)
step:              Number          // 1 | 2
eventId:           String | null   // da ?custom=<id>
event:             Object | null   // record completo da eventi.read(eventId)
activeTab:         "volontari" | "mezzi" | "materiali"
loading:           Boolean
error:             Any | null

// step 1
volontariEvento:   Array           // record da volontari-evento filtrati per evento
mezziEvento:       Array           // record da mezzi-evento filtrati per evento
materialiEvento:   Array           // record da materiali-evento filtrati per evento
filterOrg:         String          // filtro select organizzazione (step 1)
filterTurnoServizio: String        // filtro select turno:servizio combinato (step 1)
search:            String          // filtro testo libero (step 1)
orgList:           Array<String>   // lista org distinte (per select filtro)
orgPickerList:     Array           // lista org da db-volontari distinct (per modale step 2)
showOrgPicker:     Boolean         // visibilità modale org-picker

// step 2
editOrg:           String | null   // nome organizzazione selezionata
editOrgCode:       String | null   // codice organizzazione selezionata
masterV:           Array           // db-volontari filtrati per editOrg
masterM:           Array           // db-mezzi (non filtrato per org)
masterA:           Array           // db-materiali (non filtrato per org)
existingV:         Array           // volontari-evento già salvati per org+evento
existingM:         Array           // mezzi-evento già salvati per org+evento
existingA:         Array           // materiali-evento già salvati per org+evento
draft:             Object          // { [id]: { turni: Set, servizio, extraFields... } }
savingStep2:       Boolean
errorStep2:        String | null
```

## 3. Tabelle e campi

| Tabella | Uso | Campi principali |
|---|---|---|
| `eventi` | Lettura info evento (nome, turni disponibili, servizi, informazioni-aggiuntive, stato) | `nome`, `turni`, `servizi`, `informazioni-aggiuntive`, `stato` |
| `stati-preaccreditamento` | Verifica permesso modifica (valore `"aperto"`) | `nome` |
| `volontari-evento` | Accreditati step 1 + sync step 2 | `organizzazione`, `codice-organizzazione`, `evento`, `turno`, `servizio`, `codice-fiscale`, `cognome`, `nome`, + extra fields |
| `mezzi-evento` | Accreditati step 1 + sync step 2 | `organizzazione`, `codice-organizzazione`, `evento`, `turno`, `servizio`, `targa`, `categoria`, `tipologia` |
| `materiali-evento` | Accreditati step 1 + sync step 2 | `organizzazione`, `codice-organizzazione`, `evento`, `turno`, `servizio`, `id-materiale`, `codice-inventario`, `categoria`, `tipologia` |
| `db-volontari` | Master volontari (per step 2 editor e org-picker distinct) | `codice-fiscale`, `cognome`, `nome`, `codice-organizzazione`, `organizzazione`, ... |
| `db-mezzi` | Master mezzi (per step 2 editor) | `targa`, `categoria`, `tipologia`, ... |
| `db-materiali` | Master materiali (per step 2 editor) | `id-materiale`, `codice-inventario`, `categoria`, `tipologia`, ... |

## 4. Logica

### 4.1 Inizializzazione

```js
// app-pre-accreditations-manager.js
lockBrowserBack();   // Indietro ricarica la pagina, che riparte dallo step 1
mountSpa({
  view: "pre-accreditations-manager",
  steps: 2,
  loading: "spinner",
  state: { eventId: /* ?custom= */, event: null, /* ... */ },
});
```

Avvio, `goTo()`, indicatore di attesa e messaggi di errore sono quelli comuni di
`app-boot.js`. L'evento lo legge lo step 1 (`eventi.read(eventId)`).

### 4.2 ACC_CONFIG (step 2)

Per ogni tab è definita una configurazione:

```js
const ACC_CONFIG = {
  volontari: {
    masterTable:    "db-volontari",
    accTable:       "volontari-evento",
    keyField:       "codice-fiscale",       // campo ID master
    masterCopy:     ["cognome", "nome", "organizzazione", "codice-organizzazione", ...],
    turnExtraEditable: ["servizio", "note", "benefici-di-legge", "pernottamento",
                        "pranzo", "cena", "intolleranze", "cellulare", "email"],
  },
  mezzi: {
    masterTable:    "db-mezzi",
    accTable:       "mezzi-evento",
    keyField:       "targa",
    masterCopy:     ["categoria", "tipologia", "organizzazione", "codice-organizzazione", ...],
    turnExtraEditable: ["servizio"],
  },
  materiali: {
    masterTable:    "db-materiali",
    accTable:       "materiali-evento",
    keyField:       "id-materiale",
    masterCopy:     ["codice-inventario", "categoria", "tipologia", "organizzazione", "codice-organizzazione", ...],
    turnExtraEditable: ["servizio"],
  },
};
```

### 4.3 Idratazione draft (step 2)

Al caricamento dello step 2, per ogni record della tabella accredita esistente (`existingV/M/A`) viene creata una entry nel draft:

```js
draft[keyValue] = {
  turni:    new Set([r.turno]),   // un record per turno → Set
  servizio: r.servizio,
  ...extraFields,
};
```

Se lo stesso `keyField` ha più turni già salvati (più record `volontari-evento` per la stessa risorsa), la funzione aggrega i turni nel Set.

### 4.4 syncAccTable() — Diff e salvataggio

Per ogni risorsa nel draft:

1. **Delete**: record esistenti nel DB la cui chiave non è più nel draft → batch `remove()`
2. **Create**: nuovi turni presenti nel draft non ancora salvati → batch `create()`
3. **Update**: turni già salvati con campi extra cambiati → batch `update()`

I batch sono da 10 operazioni in parallelo (`Promise.all` su slice).

### 4.5 Campi extra condizionali (step 2 volontari)

Il campo `informazioni-aggiuntive` dell'evento contiene una lista CSV di keyword. I campi extra vengono mostrati solo se la keyword corrispondente è presente:

| Keyword in `informazioni-aggiuntive` | Campo mostrato |
|---|---|
| `note` | Note |
| `benefici-di-legge` | Benefici di legge |
| `pernottamento` | Pernottamento |
| `pranzo` | Pranzo |
| `cena` | Cena |
| `intolleranze` | Intolleranze alimentari |
| `cellulare` | Cellulare |
| `email` | Email |

### 4.6 Filtri step 1

- **Organizzazione**: select popolato con `orgList` (derived da `volontariEvento` distinct sul tab attivo). Filtro exact match.
- **Turno/Servizio**: select con combinazioni `turno:servizio` presenti nei dati. Filtro exact match su entrambi.
- **Ricerca testo**: filtro su cognome+nome (volontari) o targa (mezzi) o id-materiale (materiali), case-insensitive.

## 5. Componenti UI

### 5.1 Step 1 — Header evento

Box Bulma con nome evento, data/luogo (se presenti), badge stato (es. `is-success` per "Aperto", `is-warning` per "Chiuso").

### 5.2 Step 1 — Tab + filtri

Bulma `tabs` per volontari/mezzi/materiali. Filtri sotto i tab: select organizzazione, select turno+servizio, input ricerca. "Pulisci filtri" azzera tutto.

### 5.3 Step 1 — Tabella accreditati

`is-fullwidth is-striped is-hoverable is-size-7` con colonne variabili per tab.

**Volontari:** Org | Prov | Cognome | Nome | Turno | Servizio | ...extra  
**Mezzi:** Org | Prov | Targa | Categoria | Tipologia | Turno | Servizio  
**Materiali:** Org | Prov | ID | Codice inventario | Categoria | Tipologia | Turno | Servizio

### 5.4 Step 1 — Modale org-picker

- Apre modale Bulma.
- Lista `orgPickerList` (da `db-volontari` distinct `organizzazione`).
- Ricerca interna per nome/codice.
- Click su org → chiude modale, imposta `editOrg/editOrgCode`, `goTo(2)`.

### 5.5 Step 1 — Permesso modifica

Condizione per mostrare "Modifica preaccreditamento":
```js
event?.["stato"] === "Aperto"   // valore da eventi, verificato contro stati-preaccreditamento
```

### 5.5 bis Nuovo evento (`?new=1`)

Il pulsante **Nuovo evento** della home (solo amministratori) apre la SPA senza evento, con la finestra di
modifica vuota. Serve il permesso di inserimento su `eventi`.

- **Nome** obbligatorio e non già usato: collega i preaccreditamenti al loro evento.
- **Codice**, in «Nuovo evento» e in «Modifica evento»: in sola lettura se l'evento ne ha già uno (non si
  riscrive), altrimenti si può scrivere a mano o creare con **Genera codice**; un codice già usato viene rifiutato.
  Il codice generato è di 5 caratteri casuali, con lo stesso alfabeto del codice intervento di segreteria-campo
  (`ACDEFGHJKLMNPQRTUWXY3479`, senza le coppie che si confondono a voce o scritte), verificato con una `list`
  filtrata, al massimo 12 tentativi; se il controllo fallisce non si salva. In un evento nuovo lasciato senza
  codice lo assegna la creazione. Gli eventi inseriti dalla scheda o importati possono restare senza.
- Dopo la creazione la pagina si ricarica su `custom=<id>`; **Annulla** torna alla home.

### 5.6 Step 2 — Lista risorse

Ogni risorsa è una box Bulma con:
- Info master (cognome+nome / targa / id-materiale)
- Checkbox per ogni turno disponibile nell'evento
- Per ogni turno spuntato: select servizio (obbligatorio) + campi extra se abilitati
- Risorsa senza nessun turno spuntato → verrà rimossa dagli accreditati al salvataggio

### 5.7 Step 2 — Pulsanti

- **Salva**: esegue `syncAccTable()` e ricarica la pagina.
- **Annulla**: `goTo(1)` senza salvare (draft scartato).

## 6. WorkTableClient

```js
// init
const client = new WorkTableClient(window.APP_CONFIG);

// step 1 — carica evento e accreditati
const event = await client.table("eventi").read(eventId);
const evFilter = [client.filter("evento", "eq", event.nome)];
const [resV, resM, resA] = await Promise.all([
  client.table("volontari-evento").list({ filters: evFilter, size: 5000 }),
  client.table("mezzi-evento").list({ filters: evFilter, size: 5000 }),
  client.table("materiali-evento").list({ filters: evFilter, size: 5000 }),
]);

// step 1 — org-picker (distinct per modale)
const orgRes = await client.table("db-volontari").distinct("organizzazione", "codice-organizzazione");

// step 2 — master per tab (esempio volontari)
const masterRes = await client.table("db-volontari").list({
  filters: [client.filter("codice-organizzazione", "eq", editOrgCode)],
  size: 5000,
});

// step 2 — accreditati esistenti per org+evento
const existingRes = await client.table("volontari-evento").list({
  filters: [
    client.filter("evento", "eq", event.nome),
    client.filter("codice-organizzazione", "eq", editOrgCode),
  ],
  size: 5000,
});

// step 2 — sync (create/update/remove)
await client.table("volontari-evento").create({ data });
await client.table("volontari-evento").update(id, { data });
await client.table("volontari-evento").remove(id);
```

## 7. Permessi

`client.table(name).permissions()` viene chiamato al mount del tab per verificare create/update/remove. Se i permessi non lo consentono, il pulsante "Modifica preaccreditamento" non compare indipendentemente dallo stato evento.

## 8. File

| File | Ruolo |
|---|---|
| `app-pre-accreditations-manager.js` | Entry point: stato iniziale, lockBrowserBack(), `mountSpa()` (vedi `app-boot.js`) |
| `views/pre-accreditations-manager/step1.js` | Vista consultazione accreditati (sola lettura + org-picker) |
| `views/pre-accreditations-manager/step2.js` | Editor preaccreditamento per org: draft, ACC_CONFIG, syncAccTable() |
| `pre-accreditations-manager.inc.php` | Mount PHP via `mountMiniApp()` |
| `dashboard-pre-accreditations-manager.inc.php` | Alias dashboard (require del file sopra) |
