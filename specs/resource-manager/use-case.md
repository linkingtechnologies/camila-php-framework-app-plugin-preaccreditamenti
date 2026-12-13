# Use Case — resource-manager

## Identificativo

UC-RM — Gestione database master risorse (wizard 2 step CRUD)

---

## Contesto di sistema

Strumento CRUD per la gestione del database master delle risorse operative: volontari, mezzi e materiali. I record del master vengono poi usati come sorgente per i preaccreditamenti degli eventi.

---

## Goal

Consentire a un operatore abilitato di creare, visualizzare, modificare ed eliminare le risorse nei database master.

---

## Primary Actor

Operatore di segreteria / Amministratore risorse

---

## Stakeholders e interessi

| Stakeholder | Interesse |
|---|---|
| Operatore segreteria | Tenere aggiornato l'elenco delle risorse disponibili |
| Coordinatore operativo | Disporre di un master accurato da cui attingere per i preaccreditamenti |
| Responsabile organizzazione | Vedere e gestire solo le risorse della propria organizzazione |

---

## Precondizioni

- L'operatore è autenticato.
- L'operatore ha i permessi di lettura sulla tabella del tab corrente.

---

## Postcondizioni

- Il database master riflette le modifiche apportate dall'operatore (nuovo record / record aggiornato / record eliminato).

---

## Main Success Scenario

### Step 1 — Lista risorse

1. La SPA carica il tab attivo (`volontari` di default) con paginazione server-side (10 record per pagina).
2. L'operatore può filtrare per organizzazione (select da `distinct`) e per singola colonna (filtro testuale con operatore `cs` — contains).
3. L'operatore può ordinare per colonna cliccando l'intestazione.
4. Se possiede il permesso di creazione, compare il pulsante **Nuovo**.
5. Per ogni riga: pulsante **Modifica** (se permesso update) e **Elimina** (se permesso delete).
6. L'operatore può fare **doppio click su una riga** per aprire direttamente la maschera di modifica (equivalente al pulsante Modifica; ignorato se non ha permesso update).

### Step 2 — Creazione / Modifica

1. L'operatore clicca **Nuovo**, **Modifica** o fa doppio click su una riga.
2. La SPA mostra il form corrispondente al tab (`RM_CONFIG` per tab).
3. L'operatore compila i campi. La dropdown `categoria` filtra le opzioni di `tipologia` (dipendenza).
4. Il pulsante **Salva** è abilitato solo se il form è dirty (modifiche non salvate rilevate da `isDirty()`).
5. Alla conferma, la SPA esegue `create()` o `update()` e torna allo step 1.

### Step 1 — Eliminazione

1. L'operatore clicca **Elimina**.
2. Il browser mostra un `confirm()`.
3. Confermato, la SPA esegue `remove()` e ricarica la pagina corrente.

---

## Extensions

### 1a. Tab senza permessi di lettura

- Il tab è disabilitato e la lista non viene caricata.

### 1b. Errore di rete al caricamento lista

- Viene mostrata una notifica `is-danger`. L'operatore può riprovare.

### 2a. Errore di salvataggio

- Viene mostrato un messaggio di errore `is-danger` nel form. L'operatore può riprovare senza perdere i dati inseriti.

### 2b. Codice fiscale duplicato (volontari)

- Errore restituito dal server. Viene mostrato un messaggio `is-danger`.

### 3a. Eliminazione annullata

- L'operatore clicca **Annulla** nel `confirm()`. Nessuna modifica.

### 4a. Back del browser durante il wizard

- Il popstate viene intercettato e la pagina viene ricaricata.
