# ProtezioNET – Preaccreditamenti

Preaccreditamento di volontari, mezzi e materiali agli eventi di Protezione Civile: le organizzazioni
indicano le risorse disponibili per turno e servizio, chi coordina vede i totali, stampa la modulistica e
tiene le anagrafiche permanenti. L'interfaccia è in italiano.

È un plugin del [Camila PHP Framework](https://github.com/linkingtechnologies/camila-php-framework).

---

## Indice

1. [Utilizzo in locale (Windows)](#1-utilizzo-in-locale-windows)
2. [Installazione su server remoto](#2-installazione-su-server-remoto)
3. [Primo accesso](#3-primo-accesso)
4. [Installazione su un'applicazione Camila esistente](#4-installazione-su-unapplicazione-camila-esistente)

I pacchetti dei punti 1 e 2 si scaricano già pronti dalle
[Release](https://github.com/linkingtechnologies/camila-php-framework-app-plugin-preaccreditamenti/releases),
quando ce n'è una pubblicata, oppure si generano:

| Pacchetto | Uso |
|---|---|
| `preaccreditamenti-win-local-nginx-AAAA-MM-GG.zip` | in locale su Windows, con PHP e nginx inclusi |
| `preaccreditamenti-remote-AAAA-MM-GG.zip` | su un server con PHP 8.3 e MySQL |

Scaricando dalle Release si passa direttamente a [1.2](#12-avviare) o a [2.2](#22-copiare-i-file). Gli altri file
elencati in una Release, *Source code*, contengono solo i sorgenti del plugin.

**Generarli con GitHub Actions.** Chi ha accesso in scrittura al repository avvia **Actions → build packages →
Run workflow**: i pacchetti restano allegati all'esecuzione e, spuntando *release*, vengono pubblicati nelle
Release. Il workflow è [.github/workflows/build.yml](.github/workflows/build.yml).

**Generarli a mano.** Con gli script di [peichp](https://github.com/linkingtechnologies/peichp), che scaricano
PHP, il framework e il plugin. Su Windows vanno eseguiti in **WSL** (Windows Subsystem for Linux), con `git`,
`wget`, `unzip`, `zip`, `tar`, `sed` e `jq` installati e la connessione a Internet.

```sh
git clone https://github.com/linkingtechnologies/peichp.git
cd peichp/
chmod +x *.sh
```

---

## 1. Utilizzo in locale (Windows)

Una volta ottenuto il pacchetto, l'applicazione funziona senza connessione a Internet.

### 1.1 Generare il pacchetto

```sh
./build-worktable-app.sh win-local-nginx preaccreditamenti it \
  "ProtezioNET - Preaccreditamenti" "Preaccreditamenti" "ProtezioNET" \
  "worktable,preaccreditamenti"
```

Si ottiene il file `preaccreditamenti-win-local-nginx-AAAA-MM-GG.zip`.

### 1.2 Avviare

1. Estrarre lo ZIP in una cartella in cui si possa scrivere.
2. Eseguire `avvia_server.bat` (`avvia_server_8080.bat` se la porta 80 è occupata).
3. Aprire `http://localhost/app/preaccreditamenti/` (con il secondo,
   `http://localhost:8080/app/preaccreditamenti/`).

Per collegarsi da altri computer della stessa rete, `mostra_indirizzi_IP.bat` elenca gli indirizzi da usare.
`ferma_server.bat` arresta il server.

---

## 2. Installazione su server remoto

Sul server serve PHP 8.3. Il database può essere SQLite (un file dentro l'applicazione) oppure MySQL.

### 2.1 Generare il pacchetto

Con **SQLite**:

```sh
./build-worktable-app.sh remote preaccreditamenti it \
  "ProtezioNET - Preaccreditamenti" "Preaccreditamenti" "ProtezioNET" \
  "preaccreditamenti"
```

Con **MySQL** si aggiunge in fondo la stringa di connessione al database del server:

```sh
./build-worktable-app.sh remote preaccreditamenti it \
  "ProtezioNET - Preaccreditamenti" "Preaccreditamenti" "ProtezioNET" \
  "preaccreditamenti" "mysql://utente:password@host:porta/nome_database"
```

In questo caso il pacchetto contiene la password del database: non va condiviso né pubblicato.

Si ottiene il file `preaccreditamenti-remote-AAAA-MM-GG.zip`. Per avere sul server anche l'importazione dei
dati di esempio, indicare `"worktable,preaccreditamenti"` come elenco dei plugin.

### 2.2 Copiare i file

Estrarre il pacchetto e trasferirne il contenuto nella cartella web del server (per esempio con FileZilla,
via SFTP):

```
app/
camila/
lib/
vendor/
cli.php
index.php
```

La cartella `app/preaccreditamenti/var/`, con le sue sottocartelle, deve essere **scrivibile** dal server web
e **non raggiungibile dal web**: contiene il database, i file caricati e i log.

### 2.3 Inizializzare

Il pacchetto delle Release usa MySQL e al posto dei dati di accesso contiene un segnaposto. **Prima di tutto**
vanno scritti i dati veri sul server, in `app/preaccreditamenti/var/1270014001.inc.php`: la stessa stringa
`mysql://utente:password@host:porta/nome_database` in **tutte** le righe `CAMILA_DB_DSN` e `CAMILA_AUTH_DSN`
(due per nome). Il database deve esistere già.

1. Aprire una sola volta `https://www.example.com/app/preaccreditamenti/install.php`: crea le tabelle.
   **Eseguirlo di nuovo azzera i dati.**
2. Cancellare dal server `app/preaccreditamenti/install.php`.
3. Cancellare `app/preaccreditamenti/plugins/preaccreditamenti/tables/camila_users.csv`: contiene gli account
   iniziali, dopo l'installazione non serve più e non deve restare scaricabile.

L'applicazione è su `https://www.example.com/app/preaccreditamenti/`.

---

## 3. Primo accesso

| Utente | Ruolo |
|---|---|
| `admin1` | amministratore: eventi, anagrafiche, configurazione |
| `oper1` | operatore |
| `ORG0001`, `ORG0002`, … | un account per organizzazione |

Le password iniziali non sono scritte qui e sono uguali in tutte le installazioni (le organizzazioni ne hanno
una in comune): **vanno cambiate prima di dare accesso all'applicazione**.

Per provare l'applicazione con dati di esempio, un amministratore usa **Configurazione → Importa dati
esempio** (richiede il plugin
[worktable](https://github.com/linkingtechnologies/camila-php-framework-app-plugin-worktable)).

---

## 4. Installazione su un'applicazione Camila esistente

Copiare questo repository in `app/<app>/plugins/preaccreditamenti/`, poi da `app/<app>/`:

```sh
php cli.php init-plugin preaccreditamenti it
php cli.php generate-plugin-docs preaccreditamenti it
```

Per l'importazione dei dati di esempio serve anche il plugin
[worktable](https://github.com/linkingtechnologies/camila-php-framework-app-plugin-worktable).

---

## Documentazione

* Utenti: le guide delle pagine (`views/*/guide.it.md`) e `docs/`.
* Sviluppatori: [AGENTS.md](AGENTS.md) (in inglese) e `specs/`.
* Regole comuni a tutti i plugin:
  [linee guida SPA](https://github.com/linkingtechnologies/camila-php-framework/blob/master/camila/specs/framework/plugin-spa-guidelines.md).
