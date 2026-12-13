# Use Case — pre-accreditations-manager

## Identificativo

UC-PAM — Gestione preaccreditamenti per evento (wizard 2 step)

---

## Contesto di sistema

Strumento per la gestione operativa dei preaccreditamenti di un evento: visualizza le risorse già accreditate e permette a un operatore di modificare il preaccreditamento di una singola organizzazione (volontari, mezzi, materiali).

---

## Goal

Consentire a un operatore di consultare e modificare i preaccreditamenti di un evento, selezionando per ogni risorsa i turni e il servizio di competenza.

---

## Primary Actor

Operatore di segreteria / Coordinatore operativo

---

## Stakeholders e interessi

| Stakeholder | Interesse |
|---|---|
| Operatore segreteria | Inserire o aggiornare il preaccreditamento della propria organizzazione |
| Coordinatore operativo | Verificare le risorse preaccreditate per turno e organizzazione |
| Responsabile evento | Aprire/chiudere/sospendere le iscrizioni tramite lo stato evento |

---

## Precondizioni

- L'operatore è autenticato.
- L'URL contiene `?custom=<id>` con l'ID dell'evento.
- L'evento esiste nella tabella `eventi`.

---

## Postcondizioni

- I record nelle tabelle `volontari-evento`, `mezzi-evento`, `materiali-evento` riflettono le scelte dell'operatore (turni + servizio per ogni risorsa).

---

## Main Success Scenario

### Step 1 — Consultazione accreditati

1. La SPA legge `?custom=<id>` e carica i dati dell'evento da `client.table("eventi").read(id)`.
2. Al mount viene caricato il tab attivo (`volontari`). I dati del tab vengono filtrati per nome evento.
3. L'operatore visualizza la lista delle risorse già accreditate con filtri per organizzazione, turno/servizio e testo libero.
4. Se l'evento è in stato `Aperto`, compare il pulsante **Modifica preaccreditamento**.

### Step 2 — Editor preaccreditamento organizzazione

1. L'operatore seleziona un'organizzazione dal modale org-picker (popolato da `db-volontari` distinct).
2. La SPA carica il master della tab attiva filtrato per organizzazione (volontari) o senza filtro (mezzi, materiali).
3. Vengono caricati anche gli accreditamenti esistenti (per idratare il draft con i dati già salvati).
4. Per ogni risorsa l'operatore spunta i turni desiderati e seleziona il servizio (obbligatorio per turno selezionato).
5. Campi extra per volontari (note, benefici di legge, pernottamento, pranzo, cena, intolleranze, cellulare, email) compaiono solo se abilitati nel campo `informazioni-aggiuntive` dell'evento.
6. Il salvataggio esegue una diff (crea/aggiorna/elimina) tra il draft e i record esistenti nelle tabelle evento, in batch da 10.
7. Al termine la pagina viene ricaricata.

---

## Extensions

### 1a. ID evento mancante

- La SPA mostra un avviso `is-warning` e non procede.

### 1b. Evento non trovato

- La SPA mostra un errore `is-danger`.

### 1c. Evento chiuso o sospeso

- Il pulsante **Modifica preaccreditamento** non compare. La vista è in sola lettura.

### 2a. Turno selezionato senza servizio

- Il salvataggio è bloccato con messaggio di validazione.

### 2b. Errore di rete durante il salvataggio

- Viene mostrato un messaggio di errore `is-danger` nella testata dello step 2. Il draft non viene perso.

### 4a. Back del browser durante il wizard

- Il popstate viene intercettato e la pagina viene ricaricata per evitare stati inconsistenti.
