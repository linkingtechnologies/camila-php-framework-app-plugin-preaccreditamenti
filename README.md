# ProtezioNET – Preaccreditamenti

[![PHP](https://img.shields.io/badge/dynamic/regex?url=https%3A%2F%2Fraw.githubusercontent.com%2Flinkingtechnologies%2Fpeichp%2Fmain%2Fbuild-worktable-app.sh&search=PHP_VERSION%3D%22%28%5B0-9.%5D%2B%29%22&replace=%241&label=PHP&color=777bb4)](https://github.com/linkingtechnologies/peichp/blob/main/build-worktable-app.sh)
[![nginx](https://img.shields.io/badge/dynamic/regex?url=https%3A%2F%2Fraw.githubusercontent.com%2Flinkingtechnologies%2Fpeichp%2Fmain%2Fbuild-worktable-app.sh&search=NGINX_VERSION%3D%22%28%5B0-9.%5D%2B%29%22&replace=%241&label=nginx&color=009639)](https://github.com/linkingtechnologies/peichp/blob/main/build-worktable-app.sh)

Preaccreditamento di volontari, mezzi e materiali agli eventi di Protezione Civile: le organizzazioni
indicano le risorse disponibili per turno e servizio, chi coordina vede i totali, stampa la modulistica e
tiene le anagrafiche permanenti. L'interfaccia è in italiano.

È un plugin del [Camila PHP Framework](https://github.com/linkingtechnologies/camila-php-framework).

---

## Indice

1. [Ottenere il pacchetto](#1-ottenere-il-pacchetto)
2. [Utilizzo in locale](#2-utilizzo-in-locale)
3. [Installazione su server remoto](#3-installazione-su-server-remoto)
4. [Primo accesso](#4-primo-accesso)
5. [Codici QR delle organizzazioni](#5-codici-qr-delle-organizzazioni)

---

## 1. Ottenere il pacchetto

| Pacchetto | Uso |
|---|---|
| `preaccreditamenti-win-local-nginx-AAAA-MM-GG.zip` | in locale su Windows, con PHP e nginx inclusi |
| `preaccreditamenti-remote-AAAA-MM-GG.zip` | su un server con PHP 8.3 e MySQL o SQLite |
| `preaccreditamenti-linux-local-nginx-AAAA-MM-GG.tar.gz` | in locale su Linux (x86-64), con PHP e nginx inclusi |

Con ogni Release c'è anche un'[immagine Docker](#docker).

### 1.1 Scaricarlo

I pacchetti già pronti sono nelle
[Release](https://github.com/linkingtechnologies/camila-php-framework-app-plugin-preaccreditamenti/releases).
Gli altri file elencati in una Release, *Source code*, contengono solo i sorgenti del plugin.

### 1.2 Generarlo a mano

Si usano gli script di [peichp](https://github.com/linkingtechnologies/peichp), che scaricano
PHP, il framework e il plugin. Su Windows vanno eseguiti in **WSL** (Windows Subsystem for Linux), con `git`,
`wget`, `unzip`, `zip`, `tar`, `sed` e `jq` installati e la connessione a Internet.

```sh
git clone https://github.com/linkingtechnologies/peichp.git
git clone https://github.com/linkingtechnologies/camila-php-framework-app-plugin-preaccreditamenti.git
cd peichp/
chmod +x *.sh
```

I parametri dell'applicazione sono nel file [`.peichp/app.env`](.peichp/app.env) di questo repository.

#### Pacchetto per l'uso in locale

```sh
./build-app.sh ../camila-php-framework-app-plugin-preaccreditamenti/.peichp/app.env win-local-nginx
```

Si ottiene il file `preaccreditamenti-win-local-nginx-AAAA-MM-GG.zip`.

#### Pacchetto per Linux

```sh
./build-app.sh ../camila-php-framework-app-plugin-preaccreditamenti/.peichp/app.env linux-local-nginx
```

PHP e nginx vengono compilati, quindi serve più tempo e lo script installa compilatori e librerie. Si ottiene
il file `preaccreditamenti-linux-local-nginx-AAAA-MM-GG.tar.gz`, che gira su sistemi con librerie uguali o più
recenti di quelle della macchina che lo ha costruito (le Release sono costruite su Debian 12).

#### Pacchetto per il server

Con **SQLite**:

```sh
DB_ENGINE=sqlite ./build-app.sh ../camila-php-framework-app-plugin-preaccreditamenti/.peichp/app.env remote
```

Con **MySQL** si passa la stringa di connessione al database del server:

```sh
DB_DSN="mysql://utente:password@host:porta/nome_database" \
  ./build-app.sh ../camila-php-framework-app-plugin-preaccreditamenti/.peichp/app.env remote
```

Senza `DB_DSN` né `DB_ENGINE`, il pacchetto contiene una stringa MySQL di esempio, da completare sul server.

In questo caso il pacchetto contiene la password del database: non va condiviso né pubblicato.

Si ottiene il file `preaccreditamenti-remote-AAAA-MM-GG.zip`.

---

## 2. Utilizzo in locale

Una volta ottenuto il pacchetto, l'applicazione funziona senza connessione a Internet.

### Windows

1. Estrarre lo ZIP in una cartella in cui si possa scrivere.
2. Eseguire `avvia_server.bat` (`avvia_server_8080.bat` se la porta 80 è occupata).
3. Aprire `http://localhost/app/preaccreditamenti/` (con il secondo,
   `http://localhost:8080/app/preaccreditamenti/`).

Per collegarsi da altri computer della stessa rete, `mostra_indirizzi_IP.bat` elenca gli indirizzi da usare.
`ferma_server.bat` arresta il server.

### Linux

Per PC x86-64 con Debian 12, Ubuntu 24.04 o successivi. Da terminale, come utente normale (senza `sudo`):

```sh
mkdir preaccreditamenti
tar -xzf preaccreditamenti-linux-local-nginx-*.tar.gz -C preaccreditamenti
cd preaccreditamenti
./avvia_server_8080.sh
```

Aprire `http://localhost:8080/app/preaccreditamenti/`. Per fermare: `./ferma_server.sh`.

### Docker

```sh
docker run -p 8080:8080 -v preaccreditamenti-dati:/opt/app/nginx/html/app/preaccreditamenti/var ghcr.io/linkingtechnologies/preaccreditamenti:latest
```

Aprire `http://localhost:8080/app/preaccreditamenti/`. I dati restano nel volume `preaccreditamenti-dati`.
**Cambiare le password iniziali** ([Primo accesso](#4-primo-accesso)) prima di dare accesso.

---

## 3. Installazione su server remoto

Sul server serve PHP 8.3. Il database può essere SQLite (un file dentro l'applicazione) oppure MySQL.

### 3.1 Copiare i file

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

### 3.2 Inizializzare

Il pacchetto delle Release usa MySQL e al posto dei dati di accesso contiene un segnaposto. **Prima di tutto**
vanno scritti i dati veri sul server, in `app/preaccreditamenti/var/database-config.inc.php`: la stringa
`mysql://utente:password@host:porta/nome_database` si scrive una sola volta, nella riga `$dsn`, e vale sia per
l'applicazione sia per l'autenticazione. Il database deve esistere già.

1. Aprire una sola volta `https://www.example.com/app/preaccreditamenti/install.php`: crea le tabelle.
   **Eseguirlo di nuovo azzera i dati.**
2. Cancellare dal server `app/preaccreditamenti/install.php`.
3. Cancellare `app/preaccreditamenti/plugins/preaccreditamenti/tables/camila_users.csv`: contiene gli account
   iniziali, dopo l'installazione non serve più e non deve restare scaricabile.

L'applicazione è su `https://www.example.com/app/preaccreditamenti/`.

---

## 4. Primo accesso

| Utente | Ruolo |
|---|---|
| `admin1` | amministratore: eventi, anagrafiche, configurazione |
| `oper1` | operatore |
| `ORG0001`, `ORG0002`, … | un account per organizzazione |

Le password iniziali non sono scritte qui e sono uguali in tutte le installazioni (le organizzazioni ne hanno
una in comune): **vanno cambiate prima di dare accesso all'applicazione**.

Per provare l'applicazione con dati di esempio, un amministratore usa **Configurazione → Importa dati
esempio**.

---

## 5. Codici QR delle organizzazioni

Il modulo di accreditamento di un evento stampa, per ogni organizzazione, un codice e il suo QR. Al campo li
legge la [segreteria campo](https://github.com/linkingtechnologies/camila-php-framework-app-plugin-segreteria-campo),
che di solito è un'installazione diversa.

Il codice si ricava dal nome dell'organizzazione ed è uguale in tutte le installazioni: **non c'è niente da
copiare o configurare**. La chiave usata è pubblica, quindi chi conosce il nome di un'organizzazione può
calcolarne il codice.

Se servono codici che non si possano calcolare, scrivi un segreto di tua scelta (una riga, lunga e casuale)
nel file `var/code.key` e copia lo stesso file nell'installazione della segreteria campo, prima di stampare
i moduli. Il file non viene mai creato da solo. Conservalo insieme al database: se si perde, i codici
cambiano e i moduli vanno ristampati. Non pubblicarlo.

---

## Documentazione

* Sviluppatori: [AGENTS.md](AGENTS.md), [test](tests/README.md) (in inglese) e `specs/`.
* Regole comuni a tutti i plugin:
  [linee guida SPA](https://github.com/linkingtechnologies/camila-php-framework/blob/master/camila/specs/framework/plugin-spa-guidelines.md).
