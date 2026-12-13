// ./views/pre-accreditations-manager/step1.js
export async function Step1(props) {
  const { state, client, goTo, html, render, root } = props;

  // -------------------- STATE INIT --------------------
  
  
  
  state.selectedFilterByTab = state.selectedFilterByTab || {};
  state.selectedOrgByTab = state.selectedOrgByTab || {};
  
  state.step1.sortByTab = state.step1.sortByTab || {
	volontari: { key: "cognome", dir: "asc" },
	mezzi: { key: "categoria", dir: "asc" },
	materiali: { key: "__key_internal", dir: "asc" },
  };


  if (!("volontari" in state.selectedFilterByTab)) state.selectedFilterByTab.volontari = "all";
  if (!("mezzi" in state.selectedFilterByTab)) state.selectedFilterByTab.mezzi = "all";
  if (!("materiali" in state.selectedFilterByTab)) state.selectedFilterByTab.materiali = "all";

  if (!("volontari" in state.selectedOrgByTab)) state.selectedOrgByTab.volontari = "all";
  if (!("mezzi" in state.selectedOrgByTab)) state.selectedOrgByTab.mezzi = "all";
  if (!("materiali" in state.selectedOrgByTab)) state.selectedOrgByTab.materiali = "all";

  state.step1 = state.step1 || {};
  
  // ---- EVENT EDIT MODAL STATE ----
  state.step1.perms = state.step1.perms || {};
  state.step1.loadingPerms = state.step1.loadingPerms || {};
  state.step1.permPromises = state.step1.permPromises || {};


  state.step1.eventEdit = state.step1.eventEdit || {};
  if (typeof state.step1.eventEdit.open !== "boolean") state.step1.eventEdit.open = false;
  if (!("form" in state.step1.eventEdit)) state.step1.eventEdit.form = null;
  if (typeof state.step1.eventEdit.saving !== "boolean") state.step1.eventEdit.saving = false;
  if (!("error" in state.step1.eventEdit)) state.step1.eventEdit.error = null;


  if (typeof state.step1.addModalOpen !== "boolean") state.step1.addModalOpen = false;
  if (!("orgMasterList" in state.step1)) state.step1.orgMasterList = null; // [{name, code}]
  if (!("addOrgSelected" in state.step1)) state.step1.addOrgSelected = "all";
  if (!("addOrgError" in state.step1)) state.step1.addOrgError = null;
  if (typeof state.step1.loadingOrgMaster !== "boolean") state.step1.loadingOrgMaster = false;

  state.step1.searchByTab = state.step1.searchByTab || { volontari: "", mezzi: "", materiali: "" };

  let loadingEvent = false;
  let errorEvent = null;

  let loadingTab = false;
  let errorTab = null;



async function ensureTablePerms(tableName) {
  state.step1.perms = state.step1.perms || {};
  state.step1.loadingPerms = state.step1.loadingPerms || {};
  state.step1.permPromises = state.step1.permPromises || {};

  if (state.step1.perms[tableName]) return state.step1.perms[tableName];

  if (state.step1.permPromises[tableName]) return state.step1.permPromises[tableName];

  state.step1.loadingPerms[tableName] = true;
  render(view(), root);

  const p = (async () => {
    try {
      const res = await client.table(tableName).permissions();
      const data = res?.data || res || null;

      const can = data?.can || null;
      state.step1.perms[tableName] = can && typeof can === "object"
        ? { create: !!can.create, read: !!can.read, update: !!can.update, delete: !!can.delete }
        : { create: false, read: false, update: false, delete: false };

      return state.step1.perms[tableName];
    } catch (e) {
      state.step1.perms[tableName] = { create: false, read: false, update: false, delete: false };
      return state.step1.perms[tableName];
    } finally {
      state.step1.loadingPerms[tableName] = false;
      delete state.step1.permPromises[tableName];
      render(view(), root);
    }
  })();

  state.step1.permPromises[tableName] = p;
  return p;
}


function canUpdateEventi() {
  return !!state.step1.perms?.eventi?.update; // deny-by-default
}

function isPermLoading(tableName) {
  return !!state.step1.loadingPerms?.[tableName];
}

function canModifyAccreditations() {
  if (!state.event) return false;

  const stato =
    state.event?.["stato-preaccreditamento"] ??
    state.event?.statoPreaccreditamento ??
    state.event?.stato ??
    null;

  return String(stato || "").trim().toLowerCase() === "aperto";
}


  // -------------------- UTILS --------------------

function parseCsv(v) {
  if (!v) return [];
  return String(v)
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
}

function toCsv(list) {
  const clean = (list || [])
    .map((x) => String(x ?? "").trim())
    .filter(Boolean);
  // dedup deterministico
  const uniq = Array.from(new Set(clean));
  return uniq.join(",");
}

const EVENT_STATUS_OPTIONS = ["Aperto", "Chiuso", "Sospeso"];

const INFO_EXTRA_ALLOWED = [
  "benefici-di-legge",
  "n-giorni-benefici-di-legge",
  "cellulare",
  "email",
  "pernottamento",
  "note",
];

function normalizeEventStatus(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return "Aperto";
  const hit = EVENT_STATUS_OPTIONS.find((opt) => opt.toLowerCase() === s.toLowerCase());
  return hit || "Aperto";
}

function normalizeInfoExtra(list) {
  const setAllowed = new Set(INFO_EXTRA_ALLOWED);
  const clean = (list || [])
    .map((x) => String(x ?? "").trim())
    .filter(Boolean)
    .filter((x) => setAllowed.has(x));

  const uniq = new Set(clean);
  uniq.add("note"); // ✅ obbligatorio
  return Array.from(uniq);
}


function validateEventEditForm(f) {
  if (!f) return { ok: false, msg: "Form non inizializzata." };

  if (state.isNew && !String(f.nome || "").trim()) return { ok: false, msg: "Nome obbligatorio." };

  const di = String(f["data-inizio"] || "").trim();
  const df = String(f["data-fine"] || "").trim();

  if (!di) return { ok: false, msg: "Data inizio obbligatoria." };
  if (!df) return { ok: false, msg: "Data fine obbligatoria." };

  const d1 = new Date(di);
  const d2 = new Date(df);
  if (Number.isNaN(d1.getTime())) return { ok: false, msg: "Data inizio non valida." };
  if (Number.isNaN(d2.getTime())) return { ok: false, msg: "Data fine non valida." };
  if (d2.getTime() < d1.getTime()) return { ok: false, msg: "Data fine deve essere ≥ data inizio." };

  const stato = String(f["stato-preaccreditamento"] || "").trim();
  if (stato && !EVENT_STATUS_OPTIONS.includes(stato)) {
    return { ok: false, msg: "Stato preaccreditamento non valido." };
  }

  return { ok: true };
}

async function openEditEventModal() {
  if (!state.event) return;

// se non ho ancora perms, provo a caricarli (deny-by-default rimane)
  if (!state.step1.perms?.eventi && !state.step1.loadingPerms?.eventi) {
    await ensureTablePerms("eventi");
  }
  if (!canUpdateEventi()) return;

  state.step1.eventEdit.error = null;
  state.step1.eventEdit.saving = false;

  state.step1.eventEdit.form = {
    codice: String(state.event.codice ?? "").trim(),
    "data-inizio": state.event["data-inizio"] ?? "",
    "data-fine": state.event["data-fine"] ?? "",
    descrizione: state.event.descrizione ?? "",
    "stato-preaccreditamento": normalizeEventStatus(state.event["stato-preaccreditamento"]),
    servizi: parseCsv(state.event.servizi),
    turni: parseCsv(state.event.turni),
    "informazioni-aggiuntive": normalizeInfoExtra(parseCsv(state.event["informazioni-aggiuntive"])),
  };

  state.step1.eventEdit.open = true;
  render(view(), root);
}

// Creating an event: the same window as "Modifica evento", plus code and name.
async function openNewEventModal() {
  await ensureTablePerms("eventi");
  if (!state.step1.perms?.eventi?.create) {
    render(view(), root);
    return;
  }

  state.step1.eventEdit.error = null;
  state.step1.eventEdit.saving = false;
  state.step1.eventEdit.form = {
    codice: "",
    nome: "",
    "data-inizio": "",
    "data-fine": "",
    descrizione: "",
    "stato-preaccreditamento": normalizeEventStatus(""),
    servizi: [],
    turni: [],
    "informazioni-aggiuntive": [],
  };
  state.step1.eventEdit.open = true;
  render(view(), root);
}

function closeEditEventModal() {
  // there is no event to show behind a new one: back to the list
  if (state.isNew) {
    window.location.href = "./?dashboard=home";
    return;
  }
  state.step1.eventEdit.open = false;
  state.step1.eventEdit.error = null;
  render(view(), root);
}

async function saveEventEditModal() {
  const f = state.step1.eventEdit.form;
  const v = validateEventEditForm(f);
  if (!v.ok) {
    state.step1.eventEdit.error = new Error(v.msg);
    render(view(), root);
    return;
  }

  state.step1.eventEdit.saving = true;
  state.step1.eventEdit.error = null;
  render(view(), root);

  try {
    const patch = {
      "data-inizio": String(f["data-inizio"] || "").trim(),
      "data-fine": String(f["data-fine"] || "").trim(),
      descrizione: String(f.descrizione || "").trim(),
      "stato-preaccreditamento": String(f["stato-preaccreditamento"] || "").trim(),
      servizi: toCsv(f.servizi),
      turni: toCsv(f.turni),
      "informazioni-aggiuntive": toCsv(normalizeInfoExtra(f["informazioni-aggiuntive"])),
    };

    if (state.isNew) {
      await createEvent(f, patch);
      return;
    }

    const code = String(f.codice || "").trim();
    if (!String(state.event?.codice ?? "").trim() && code) patch.codice = await checkTypedCode(code);

    await client.table("eventi").update(state.eventId, patch);

    // aggiorna stato locale per UI immediata (deterministico)
    state.event = { ...(state.event || {}), ...patch };

    state.step1.eventEdit.open = false;
    state.step1.eventEdit.form = null;
    render(view(), root);
  } catch (e) {
    state.step1.eventEdit.error = e;
    render(view(), root);
  } finally {
    state.step1.eventEdit.saving = false;
    render(view(), root);
  }
}

// Code of a new event: 5 random capitals, like the intervention code of the
// segreteria-campo plugin. The alphabet drops what gets confused when dictated or
// written by hand (B/8, I/1, O/0, S/5, Z/2, V/U, G/6). Random, not a counter.
async function freeEventCode() {
  const alphabet = "ACDEFGHJKLMNPQRTUWXY3479";
  for (let attempt = 0; attempt < 12; attempt++) {
    const code = Array.from({ length: 5 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
    if (!(await isEventCodeUsed(code))) return code;
  }
  throw new Error("Nessun codice disponibile: riprova.");
}

async function isEventCodeUsed(code) {
  const used = await client.table("eventi").list({
    filters: [client.filter("codice", "eq", code)],
    size: 1,
  });
  return normalizeListResponse(used).length > 0;
}

// A code typed by hand must not belong to another event.
async function checkTypedCode(code) {
  if (await isEventCodeUsed(code)) throw new Error("Esiste già un evento con questo codice.");
  return code;
}

// "Genera codice": proposes a free code, saved together with the other fields.
async function proposeEventCode() {
  const edit = state.step1.eventEdit;
  edit.error = null;
  edit.codeBusy = true;
  render(view(), root);
  try {
    edit.form.codice = await freeEventCode();
  } catch (e) {
    edit.error = e;
  } finally {
    edit.codeBusy = false;
    render(view(), root);
  }
}

// The name links the accreditations to their event, so it must not be used twice.
// The API does not check it: look before creating, then reload on the new event.
async function createEvent(f, fields) {
  const nome = String(f.nome || "").trim();
  const same = await client.table("eventi").list({
    filters: [client.filter("nome", "eq", nome)],
    size: 1,
  });
  if (normalizeListResponse(same).length) throw new Error("Esiste già un evento con questo nome.");

  const typed = String(f.codice || "").trim();
  const codice = typed ? await checkTypedCode(typed) : await freeEventCode();

  const res = await client.table("eventi").create({
    ...fields,
    codice,
    nome,
  });
  const id = res?.data ?? res;
  window.location.replace(`./?dashboard=pre-accreditations-manager&custom=${encodeURIComponent(id)}`);
}

function renderEditEventModal() {
  if (!state.step1.eventEdit.open) return null;

  const f = state.step1.eventEdit.form;
  const disabled = state.step1.eventEdit.saving;

  const err = state.step1.eventEdit.error;
  const currentStatus = normalizeEventStatus(f?.["stato-preaccreditamento"]);
  // the code already on the event: once there, it is not changed from here
  const savedCode = state.isNew ? "" : String(state.event?.codice ?? "").trim();

  return html`
    <div class="modal is-active">
      <!-- a click outside must not throw away a new event half typed -->
      <div class="modal-background" @click=${state.isNew ? null : closeEditEventModal}></div>

      <div class="modal-card" style="width: 860px; max-width: calc(100vw - 24px);">
        <header class="modal-card-head">
          <p class="modal-card-title">${state.isNew ? "Nuovo evento" : "Modifica evento"}</p>
          <button class="delete" aria-label="close" @click=${closeEditEventModal}></button>
        </header>

        <section class="modal-card-body">
          ${err
            ? html`
                <article class="message is-danger">
                  <div class="message-header"><p>Errore</p></div>
                  <div class="message-body">${safeText(err?.message || err)}</div>
                </article>
              `
            : null}

          <div class="columns is-multiline is-variable is-2">
            <div class="column ${state.isNew ? "is-4" : "is-12"}">
              <label class="label is-small">Codice</label>
              <div class="field has-addons mb-1">
                <div class="control ${state.isNew ? "is-expanded" : ""}">
                  <input
                    class="input is-small"
                    type="text"
                    maxlength="255"
                    .value=${String(f?.codice ?? "")}
                    ?readonly=${!!savedCode}
                    ?disabled=${disabled}
                    @input=${(e) => { f.codice = e?.target?.value ?? ""; render(view(), root); }}
                  />
                </div>
                ${!savedCode
                  ? html`
                      <div class="control">
                        <button
                          type="button"
                          class="button is-small ${state.step1.eventEdit.codeBusy ? "is-loading" : ""}"
                          ?disabled=${disabled || state.step1.eventEdit.codeBusy}
                          @click=${proposeEventCode}
                        >
                          Genera codice
                        </button>
                      </div>
                    `
                  : null}
              </div>
              ${state.isNew
                ? html`<p class="help">Se lo lasci vuoto lo assegna il sistema.</p>`
                : !savedCode && f?.codice
                  ? html`<p class="help">Il codice si registra con <strong>Salva</strong>.</p>`
                  : null}
            </div>

            ${state.isNew
              ? html`
                  <div class="column is-8">
                    <div class="field">
                      <label class="label is-small">Nome</label>
                      <div class="control">
                        <input
                          class="input is-small"
                          type="text"
                          maxlength="100"
                          .value=${String(f?.nome ?? "")}
                          ?disabled=${disabled}
                          @input=${(e) => { f.nome = e?.target?.value ?? ""; }}
                        />
                      </div>
                    </div>
                  </div>
                `
              : null}

            <div class="column is-4">
              <div class="field">
                <label class="label is-small">Data inizio</label>
                <div class="control">
                  <input
                    class="input is-small"
                    type="date"
                    .value=${String(f?.["data-inizio"] ?? "")}
                    ?disabled=${disabled}
                    @input=${(e) => { f["data-inizio"] = e?.target?.value ?? ""; render(view(), root); }}
                  />
                </div>
              </div>
            </div>

            <div class="column is-4">
              <div class="field">
                <label class="label is-small">Data fine</label>
                <div class="control">
                  <input
                    class="input is-small"
                    type="date"
                    min=${String(f?.["data-inizio"] ?? "")}
                    .value=${String(f?.["data-fine"] ?? "")}
                    ?disabled=${disabled}
                    @input=${(e) => { f["data-fine"] = e?.target?.value ?? ""; render(view(), root); }}
                  />
                </div>
              </div>
            </div>

            <div class="column is-4">
              <div class="field">
                <label class="label is-small">Stato preaccreditamento</label>
                <div class="control">

<div class="select is-small is-fullwidth">
  <select
    ?disabled=${disabled}
    @change=${(e) => {
      f["stato-preaccreditamento"] = normalizeEventStatus(e?.target?.value);
      render(view(), root);
    }}
  >
    ${EVENT_STATUS_OPTIONS.map(
      (x) => html`<option value=${x} ?selected=${x === currentStatus}>${x}</option>`
    )}
  </select>
</div>

                </div>
              </div>
            </div>

            <div class="column is-12">
              <div class="field">
                <label class="label is-small">Descrizione</label>
                <div class="control">
                  <textarea
                    class="textarea is-small"
                    rows="2"
                    .value=${String(f?.descrizione ?? "")}
                    ?disabled=${disabled}
                    @input=${(e) => { f.descrizione = e?.target?.value ?? ""; render(view(), root); }}
                  ></textarea>
                </div>
              </div>
            </div>

            <div class="column is-6">
              ${renderTagEditor(
                "Servizi",
                f?.servizi || [],
                (next) => { f.servizi = next; render(view(), root); },
                { disabled, placeholder: "Es. OPERATORE LOGISTICO", help: "Non togliere servizi dopo apertura preaccreditamento." }
              )}
            </div>

            <div class="column is-6">
              ${renderTagEditor(
                "Turni",
                f?.turni || [],
                (next) => { f.turni = next; render(view(), root); },
                { disabled, placeholder: "Es. TURNO 1 (4-7 FEB)", help: "Non togliere turni dopo apertura preaccreditamento." }
              )}
            </div>

            <div class="column is-12">
              ${renderInfoExtraPicker(
                f?.["informazioni-aggiuntive"] || [],
                (next) => { f["informazioni-aggiuntive"] = normalizeInfoExtra(next); render(view(), root); },
                disabled
              )}
            </div>
          </div>
        </section>

        <footer class="modal-card-foot" style="justify-content:flex-end;">
          <button class="button" ?disabled=${disabled} @click=${closeEditEventModal}>Annulla</button>
          <button class="button is-primary" ?disabled=${disabled} @click=${saveEventEditModal}>
            ${disabled ? "Salvataggio..." : state.isNew ? "Crea evento" : "Salva"}
          </button>
        </footer>
      </div>
    </div>
  `;
}

function renderTagEditor(label, items, onChange, opts = {}) {
  const disabled = !!opts.disabled;
  const placeholder = opts.placeholder || "Aggiungi…";
  const help = opts.help || "";

  const list = Array.isArray(items) ? items : [];
  let inputValue = "";

  function addToken(raw) {
    const token = String(raw ?? "").trim();
    if (!token) return;
    const next = Array.from(new Set([...list, token]));
    onChange(next);
  }

  function removeToken(token) {
    const next = list.filter((x) => x !== token);
    onChange(next);
  }

  return html`
    <div class="field">
      <label class="label is-small">${label}</label>

      <div class="tags">
        ${list.map(
          (t) => html`
            <span class="tag is-link is-light">
              ${t}
              <button
                class="delete is-small ml-1"
                ?disabled=${disabled}
                @click=${() => removeToken(t)}
              ></button>
            </span>
          `
        )}
      </div>

      <div class="field has-addons">
        <div class="control is-expanded">
          <input
            class="input is-small"
            type="text"
            ?disabled=${disabled}
            placeholder=${placeholder}
            @keydown=${(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addToken(e.target.value);
                e.target.value = "";
              }
            }}
          />
        </div>
        <div class="control">
          <button
            class="button is-small"
            ?disabled=${disabled}
            @click=${(e) => {
              const inp = e.currentTarget?.parentElement?.previousElementSibling?.querySelector("input");
              addToken(inp?.value);
              if (inp) inp.value = "";
            }}
          >
            Aggiungi
          </button>
        </div>
      </div>

      ${help ? html`<p class="help">${help}</p>` : null}
    </div>
  `;
}

function renderInfoExtraPicker(items, onChange, disabled) {
  const set = new Set(normalizeInfoExtra(items || [])); // ✅ garantisce note

  return html`
    <div class="field">
      <label class="label is-small">Informazioni aggiuntive (abilita campi extra)</label>

      <div class="columns is-multiline is-variable is-1" style="margin-top:0;">
        ${INFO_EXTRA_ALLOWED.map((k) => {
          const isNote = k === "note";
          return html`
            <div class="column is-6">
              <label class="checkbox is-size-7">
                <input
                  type="checkbox"
                  ?disabled=${disabled || isNote}   
                  .checked=${isNote ? true : set.has(k)}
                  @change=${(e) => {
                    if (isNote) return;
                    const checked = !!e?.target?.checked;
                    const next = new Set(set);
                    if (checked) next.add(k); else next.delete(k);
                    next.add("note");
                    onChange(Array.from(next));
                  }}
                />
                <span class="ml-2">${k}${isNote ? " (obbligatorio)" : ""}</span>
              </label>
            </div>
          `;
        })}
      </div>

      <p class="help">Il campo “note” è obbligatorio.</p>
    </div>
  `;
}


function getSortSpec(tab) {
  return state.step1?.sortByTab?.[tab] || null;
}

function toggleSort(tab, key) {
  state.step1.sortByTab = state.step1.sortByTab || {};
  const cur = state.step1.sortByTab[tab] || { key, dir: "asc" };

  if (cur.key === key) {
    state.step1.sortByTab[tab] = { key, dir: cur.dir === "asc" ? "desc" : "asc" };
  } else {
    state.step1.sortByTab[tab] = { key, dir: "asc" };
  }
  render(view(), root);
}

function sortRowsStable(rows, tab, getterByKey = {}) {
  const spec = getSortSpec(tab);
  if (!spec?.key) return rows;

  const get = getterByKey[spec.key] || ((r) => r?.[spec.key]);
  const mul = spec.dir === "desc" ? -1 : 1;

  // stabile: tie-breaker indice originale
  const indexed = (rows || []).map((r, i) => ({ r, i }));

  indexed.sort((a, b) => {
    const av = get(a.r);
    const bv = get(b.r);

    const as = (av ?? "").toString().trim();
    const bs = (bv ?? "").toString().trim();

    const cmp = as.localeCompare(bs, undefined, { numeric: true, sensitivity: "base" });
    if (cmp !== 0) return mul * cmp;
    return a.i - b.i;
  });

  return indexed.map((x) => x.r);
}

function renderSortTh(tab, key, label) {
  const spec = getSortSpec(tab);
  const active = spec?.key === key;
  const arrow = active ? (spec.dir === "asc" ? " ▲" : " ▼") : "";

  return html`
    <th style="cursor:pointer; user-select:none; white-space:nowrap;" @click=${() => toggleSort(tab, key)}>
      ${label}${arrow}
    </th>
  `;
}


function titleCaseIt(s) {
  // semplice title case per intestazioni
  return String(s ?? "")
    .split(" ")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function normalizeColKeyForLabel(k) {
  return String(k ?? "")
    .trim()
    .replace(/_/g, "-")
    .replace(/\s+/g, "-")
    .toLowerCase();
}

// preferred order + fallback alfabetico
function orderColumns(tab, columns) {
  const base = Array.isArray(columns) ? columns.slice() : [];

  const PREFERRED = {
    mezzi: [
      "targa",
      "marca",
      "modello",
      "categoria",
      "tipologia",
	  "organizzazione",
      "codice-organizzazione",
      "provincia",
      "proprietario",
	  "codice-inventario"
    ],
    materiali: [
      "id-materiale",
      "categoria",
      "tipologia",
	  "marca",
      "modello",
      "note-ulteriori",
	  "organizzazione",
      "codice-organizzazione",
      "provincia",
      "proprietario",
	  "codice-inventario"
    ],
  };

  const pref = PREFERRED[tab] || [];
  const prefSet = new Set(pref);

  const presentPref = pref.filter((p) => base.includes(p));
  const rest = base.filter((c) => !prefSet.has(c));

  rest.sort((a, b) => String(a).localeCompare(String(b)));
  return [...presentPref, ...rest];
}

// label override (per alcune colonne) + fallback automatico
function getColumnLabel(tab, colKey) {
  const norm = normalizeColKeyForLabel(colKey);

  // override puntuali (puoi aggiungerne quante vuoi)
  const OVERRIDES = {
    common: {
      "codice-inventario": "Cod. inventario",
      "codice-organizzazione": "Cod. org",
      "id-materiale": "ID materiale",
      "note-ulteriori": "Note ulteriori",
    },
    mezzi: {
      // esempi specifici mezzi (se servono)
      // "provincia": "Prov.",
    },
    materiali: {
      // esempi specifici materiali (se servono)
      // "proprietario": "Proprietario",
    },
  };

  if (OVERRIDES[tab] && OVERRIDES[tab][norm]) return OVERRIDES[tab][norm];
  if (OVERRIDES.common[norm]) return OVERRIDES.common[norm];

  // fallback: trattini/underscore -> spazi, poi Title Case
  const pretty = norm.replace(/-/g, " ");
  return titleCaseIt(pretty);
}

function truncateText(s, max = 80) {
  const t = String(s ?? "").trim();
  if (!t) return "";
  return t.length > max ? t.slice(0, max - 1) + "…" : t;
}

function summarizePerSlotText(perSlotMap, field = "note") {
  if (!perSlotMap || typeof perSlotMap.get !== "function") {
    return { text: "—", preview: "", title: "" };
  }

  const vals = [];
  for (const [, obj] of perSlotMap.entries()) {
    const v = obj?.[field];
    const s = String(v ?? "").trim();
    if (s) vals.push(s);
  }

  if (!vals.length) return { text: "—", preview: "", title: "" };

  const uniq = Array.from(new Set(vals));

  // tooltip con tutte le note uniche (max 20 righe per non esplodere)
  const title = uniq.slice(0, 20).join("\n") + (uniq.length > 20 ? `\n… (+${uniq.length - 20})` : "");

  if (uniq.length === 1) {
    // nota unica: mostra testo (troncato) ma tooltip completo
    return {
      text: truncateText(uniq[0], 80),
      preview: "",       // non serve
      title: uniq[0],    // tooltip completo
    };
  }

  // note diverse: label + preview delle prime 5 note (troncate)
  const previewLines = uniq.slice(0, 5).map((x) => truncateText(x, 60));
  return {
    text: `Note diverse (${uniq.length})`,
    preview: previewLines.join(" · "),
    title,
  };
}


  function normalizeListResponse(res) {
    const candidates = [
      res?.records,
      res?.data?.records,
      res?.data?.list,
      res?.data?.items,
      res?.data?.rows,
      res?.list,
      res?.items,
      res?.rows,
      res?.data,
      res,
    ];
    for (const c of candidates) if (Array.isArray(c)) return c;
    return [];
  }

  function safeText(value) {
    if (value === null || value === undefined) return "—";
    if (typeof value === "object") {
      try {
        return JSON.stringify(value);
      } catch {
        return String(value);
      }
    }
    const s = String(value);
    return s.trim() ? s : "—";
  }

  function fmtDateOnly(value) {
    if (!value) return "—";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    return d.toLocaleDateString(undefined, { year: "numeric", month: "2-digit", day: "2-digit" });
  }

  function getTurno(r) {
    return r?.TURNO ?? r?.turno ?? r?.["turno"] ?? r?.["TURNO"];
  }

  function getServizio(r) {
    return r?.SERVIZIO ?? r?.servizio ?? r?.["servizio"] ?? r?.["SERVIZIO"] ?? null;
  }

  function getSlotLabel(r) {
    const t = safeText(getTurno(r));
    const s = safeText(getServizio(r));
    if (s === "—") return t;
    return `${t} · ${s}`;
  }

  function getNote(r) {
    return r?.NOTE ?? r?.note ?? r?.["note"] ?? r?.["NOTE"] ?? null;
  }

  function getCf(r) {
    return (
      r?.["CODICE FISCALE"] ??
      r?.["codice-fiscale"] ??
      r?.codiceFiscale ??
      r?.codice_fiscale ??
      null
    );
  }

  function getCognome(r) {
    return r?.COGNOME ?? r?.cognome ?? r?.["cognome"] ?? r?.["COGNOME"];
  }

  function getNomeVol(r) {
    return r?.NOME ?? r?.nome ?? r?.["nome"] ?? r?.["NOME"];
  }

  function getOrganizzazione(r) {
    return (
      r?.ORGANIZZAZIONE ??
      r?.organizzazione ??
      r?.["organizzazione"] ??
      r?.["ORGANIZZAZIONE"] ??
      null
    );
  }

  function getCodiceOrganizzazione(r) {
    return (
      r?.["codice-organizzazione"] ??
      r?.["CODICE-ORGANIZZAZIONE"] ??
      r?.codiceOrganizzazione ??
      r?.codice_organizzazione ??
      null
    );
  }

  function getProvincia(r) {
    return r?.provincia ?? null;
  }

  function getDataNascita(r) {
    return (
      r?.["DATA DI NASCITA"] ??
      r?.["data-di-nascita"] ??
      r?.dataDiNascita ??
      r?.data_nascita ??
      null
    );
  }

  function getLuogoNascita(r) {
    return (
      r?.["LUOGO DI NASCITA"] ??
      r?.["luogo-di-nascita"] ??
      r?.luogoDiNascita ??
      r?.luogo_nascita ??
      null
    );
  }

  function getCellulare(r) {
    return r?.CELLULARE ?? r?.cellulare ?? r?.["cellulare"] ?? r?.["CELLULARE"];
  }

  function getEmail(r) {
    return r?.EMAIL ?? r?.email ?? r?.["email"] ?? r?.["EMAIL"];
  }

  function getCurrentEventName() {
    return (
      state.event?.nome ??
      state.event?.["nome"] ??
      state.event?.evento ??
      state.event?.["evento"] ??
      null
    );
  }

  function uniqTurni(rows) {
    const set = new Set();
    for (const r of rows || []) set.add(safeText(getTurno(r)));
    const arr = Array.from(set);
    arr.sort((a, b) => {
      if (a === "—") return 1;
      if (b === "—") return -1;
      return a.localeCompare(b);
    });
    return arr;
  }

  function uniqSlots(rows) {
    const set = new Set();
    for (const r of rows || []) set.add(getSlotLabel(r));
    const arr = Array.from(set);
    arr.sort((a, b) => {
      if (a === "—") return 1;
      if (b === "—") return -1;
      return a.localeCompare(b);
    });
    return arr;
  }

  function uniqOrganizzazioni(rows) {
    const set = new Set();
    for (const r of rows || []) set.add(safeText(getOrganizzazione(r)));
    const arr = Array.from(set).filter((x) => x !== "—");
    arr.sort((a, b) => a.localeCompare(b));
    return arr;
  }

  function getOrgCodeFromRows(rows, orgName) {
    if (!orgName || orgName === "all") return null;
    for (const r of rows || []) {
      if (safeText(getOrganizzazione(r)) === orgName) {
        const c = safeText(getCodiceOrganizzazione(r));
        return c !== "—" ? c : null;
      }
    }
    return null;
  }

  function getSelectedFilter(tab) {
    return state.selectedFilterByTab?.[tab] ?? "all";
  }

  function setSelectedFilter(tab, value) {
    state.selectedFilterByTab = state.selectedFilterByTab || {};
    state.selectedFilterByTab[tab] = value || "all";
    render(view(), root);
  }

  function getSelectedOrg(tab) {
    return state.selectedOrgByTab?.[tab] ?? "all";
  }

  function setSelectedOrg(tab, value) {
    state.selectedOrgByTab = state.selectedOrgByTab || {};
    state.selectedOrgByTab[tab] = value || "all";
    render(view(), root);
  }

  // ---- SEARCH (ALL TABS) ----
  function getSearch(tab) {
    return String(state.step1?.searchByTab?.[tab] ?? "").trim().toLowerCase();
  }

  function setSearch(tab, value) {
    state.step1.searchByTab =
      state.step1.searchByTab || { volontari: "", mezzi: "", materiali: "" };
    state.step1.searchByTab[tab] = value ?? "";
    render(view(), root);
  }

  function matchesSearch(row, needle) {
    const n = (needle || "").trim().toLowerCase();
    if (!n) return true;
    try {
      return JSON.stringify(row).toLowerCase().includes(n);
    } catch {
      return String(row).toLowerCase().includes(n);
    }
  }

  function filterRowsBySearch(rows, tab) {
    const needle = getSearch(tab);
    if (!needle) return rows;
    return (rows || []).filter((r) => matchesSearch(r, needle));
  }

  function renderSearchBox(tab) {
    const v = state.step1.searchByTab?.[tab] ?? "";
    return html`
      <div class="field">
        <label class="label is-small">Cerca</label>
        <div class="control">
          <input
            class="input is-small"
            type="text"
            placeholder="Cerca..."
            .value=${v}
            @input=${(e) => setSearch(tab, e?.target?.value)}
          />
        </div>
      </div>
    `;
  }

function renderFiltersRow(tab, rows) {
  return html`
    <div
      class="level-right"
      style=" max-width: 100%; display:flex; flex-wrap:wrap; gap:12px; align-items:flex-end;"
    >
      <!-- Org -->
      <div style="flex: 1 1 260px;">
        ${renderOrgFilter(tab, rows)}
      </div>

      <!-- Turni -->
      <div style="flex: 1 1 260px;">
        ${renderTurniFilter(tab, rows)}
      </div>

      <!-- Cerca: resta sulla stessa riga se c'è spazio, altrimenti va a capo -->
      <div style="flex: 2 1 320px; min-width: 0;">
        ${renderSearchBox(tab)}
      </div>
    </div>
  `;
}



  function filterRowsBySelection(rows, tab) {
    const sel = getSelectedFilter(tab);
    if (!sel || sel === "all") return rows;

    if (sel.startsWith("turno:")) {
      const turno = sel.slice("turno:".length);
      return (rows || []).filter((r) => safeText(getTurno(r)) === turno);
    }

    if (sel.startsWith("slot:")) {
      const slot = sel.slice("slot:".length);
      return (rows || []).filter((r) => getSlotLabel(r) === slot);
    }

    return rows;
  }

  // ✅ ORG filter for ALL tabs
  function filterRowsByOrg(rows, tab) {
    const org = getSelectedOrg(tab);
    if (!org || org === "all") return rows;
    return (rows || []).filter((r) => safeText(getOrganizzazione(r)) === org);
  }

  function dedupVolontariByCF(rows) {
    const map = new Map();
    for (const r of rows || []) {
      const cf = safeText(getCf(r));
      const slot = getSlotLabel(r);
      const note = safeText(getNote(r));

      if (!map.has(cf)) map.set(cf, { base: r, slots: new Set([slot]), notes: new Set() });
      else map.get(cf).slots.add(slot);

      if (note && note !== "—") map.get(cf).notes.add(note);
    }

    const out = [];
    for (const [cf, v] of map.entries()) {
      out.push({
        __cf: cf,
        __slots: Array.from(v.slots).sort((a, b) => a.localeCompare(b)),
        __notes: Array.from(v.notes),
        __base: v.base,
      });
    }

    out.sort((a, b) => {
      const aC = safeText(getCognome(a.__base));
      const bC = safeText(getCognome(b.__base));
      const c = aC.localeCompare(bC);
      if (c !== 0) return c;
      const aN = safeText(getNomeVol(a.__base));
      const bN = safeText(getNomeVol(b.__base));
      return aN.localeCompare(bN);
    });

    return out;
  }

  // -------------------- DATA FETCH --------------------
  async function fetchEvent() {
    loadingEvent = true;
    errorEvent = null;
    render(view(), root);

    try {
      const res = await client.table("eventi").read(state.eventId);
      state.event = res?.data ?? res ?? null;
      if (!state.event) throw new Error("Evento non trovato");
    } catch (e) {
      errorEvent = e;
      state.event = null;
    } finally {
      loadingEvent = false;
      render(view(), root);
    }
  }

  async function ensureEventLoaded() {
    if (state.event) return true;
    if (!state.eventId) return false;
    await fetchEvent();
    return !!state.event;
  }

  async function listByEventoName(tableName, eventName) {
    const r1 = await client.table(tableName).list({
      filters: [client.filter("evento", "eq", eventName)],
    });
    return normalizeListResponse(r1);
  }

  async function fetchTabData(tab) {
    if (!state.eventId) return;

    if (tab === "volontari" && Array.isArray(state.volontariEvento)) return;
    if (tab === "mezzi" && Array.isArray(state.mezziEvento)) return;
    if (tab === "materiali" && Array.isArray(state.materialiEvento)) return;

    loadingTab = true;
    errorTab = null;
    render(view(), root);

    try {
      const ok = await ensureEventLoaded();
      if (!ok) throw new Error("Evento non caricato (impossibile filtrare partecipanti).");

      const eventName = getCurrentEventName();
      if (!eventName) throw new Error("Nome evento mancante: impossibile filtrare partecipanti.");

      if (tab === "volontari") state.volontariEvento = await listByEventoName("volontari-evento", eventName);
      if (tab === "mezzi") state.mezziEvento = await listByEventoName("mezzi-evento", eventName);
      if (tab === "materiali") state.materialiEvento = await listByEventoName("materiali-evento", eventName);
    } catch (e) {
      errorTab = e;
      if (tab === "volontari") state.volontariEvento = [];
      if (tab === "mezzi") state.mezziEvento = [];
      if (tab === "materiali") state.materialiEvento = [];
    } finally {
      loadingTab = false;
      render(view(), root);
    }
  }

  function setTab(tab) {
    state.activeTab = tab;
    render(view(), root);
    fetchTabData(tab);
  }

  // -------------------- ADMIN: ORG PICKER (MASTER DB) --------------------
  function openAddAccModal() {
    // preselect org from current tab (if any)
    const preferred = getSelectedOrg(state.activeTab);
    if (preferred && preferred !== "all") state.step1.addOrgSelected = preferred;

    state.step1.addModalOpen = true;
    state.step1.addOrgError = null;
    render(view(), root);
    loadOrgMasterIfNeeded();
  }

  function closeAddAccModal() {
    state.step1.addModalOpen = false;
    state.step1.addOrgError = null;
    render(view(), root);
  }

  function normalizeOrgName(v) {
    return String(v ?? "").trim();
  }

  async function loadOrgMasterIfNeeded() {
    if (Array.isArray(state.step1.orgMasterList)) return;
    if (state.step1.loadingOrgMaster) return;

    state.step1.loadingOrgMaster = true;
    state.step1.addOrgError = null;
    render(view(), root);

    try {
      // master organizzazioni: da db-volontari
      const res = await client.table("db-volontari").list({
        include: ["organizzazione", "codice-organizzazione"],
        size: 5000,
      });
      const rows = normalizeListResponse(res);

      const map = new Map(); // name -> code
      for (const r of rows || []) {
        const name = normalizeOrgName(
          r?.organizzazione ?? r?.["organizzazione"] ?? r?.ORGANIZZAZIONE ?? r?.["ORGANIZZAZIONE"]
        );
        if (!name) continue;

        const codeRaw =
          r?.["codice-organizzazione"] ??
          r?.codiceOrganizzazione ??
          r?.codice_organizzazione ??
          r?.["CODICE-ORGANIZZAZIONE"] ??
          null;
        const code = normalizeOrgName(codeRaw);

        if (!map.has(name)) map.set(name, code || null);
        else if (!map.get(name) && code) map.set(name, code);
      }

      const list = Array.from(map.entries())
        .map(([name, code]) => ({ name, code: code || null }))
        .sort((a, b) => a.name.localeCompare(b.name));

      state.step1.orgMasterList = list;

      if (!state.step1.addOrgSelected || state.step1.addOrgSelected === "all") {
        state.step1.addOrgSelected = list.length ? list[0].name : "all";
      }
    } catch (e) {
      state.step1.addOrgError = e;
      state.step1.orgMasterList = [];
    } finally {
      state.step1.loadingOrgMaster = false;
      render(view(), root);
    }
  }

  function confirmAddAccreditamento() {
    const sel = state.step1.addOrgSelected;
    if (!sel || sel === "all") {
      state.step1.addOrgError = new Error("Seleziona un'organizzazione.");
      render(view(), root);
      return;
    }

    const list = Array.isArray(state.step1.orgMasterList) ? state.step1.orgMasterList : [];
    const found = list.find((x) => x?.name === sel) || null;

    // ✅ persisto in state prima di goTo
    state.editOrg = sel;
    state.editOrgCode = found?.code || null;

    // opzionale: sincronizzo anche le tendine di org (tutti i tab) su questa org
    state.selectedOrgByTab.volontari = sel;
    state.selectedOrgByTab.mezzi = sel;
    state.selectedOrgByTab.materiali = sel;

    state.step1.addModalOpen = false;
    state.step1.addOrgError = null;

    goTo(2);
  }

  function renderAddAccModal() {
    if (!state.step1.addModalOpen) return null;

    const list = Array.isArray(state.step1.orgMasterList) ? state.step1.orgMasterList : [];
    const loadingOrg = !!state.step1.loadingOrgMaster;
    const err = state.step1.addOrgError;
	

    return html`
      <div class="modal is-active">
        <div class="modal-background" @click=${closeAddAccModal}></div>
        <div class="modal-card" style="width: 720px; max-width: calc(100vw - 24px);">
          <header class="modal-card-head">




            <p class="modal-card-title">Modifica preaccreditamento</p>
            <button class="delete" aria-label="close" @click=${closeAddAccModal}></button>
          </header>

          <section class="modal-card-body">
            ${err
              ? html`
                  <article class="message is-danger">
                    <div class="message-header"><p>Errore</p></div>
                    <div class="message-body">${safeText(err?.message || err)}</div>
                  </article>
                `
              : null}

            <div class="field">
              <label class="label">Organizzazione</label>
              <div class="control">
                <div class="select is-fullwidth">
                  <select
                    ?disabled=${loadingOrg}
                    .value=${state.step1.addOrgSelected || "all"}
                    @change=${(e) => {
                      state.step1.addOrgSelected = e?.target?.value || "all";
                      render(view(), root);
                    }}
                  >
                    ${list.length
                      ? list.map((o) => html`<option value=${o.name}>${o.name}</option>`)
                      : html`<option value="all">Nessuna organizzazione trovata</option>`}
                  </select>
                </div>
              </div>
              <p class="help">Seleziona l’organizzazione per proseguire con il preaccreditamento.</p>
            </div>

            ${loadingOrg
              ? html`<div class="notification is-info is-light">Caricamento organizzazioni...</div>`
              : null}
          </section>

          <footer class="modal-card-foot" style="justify-content: flex-end;">
            <button class="button" ?disabled=${loadingOrg} @click=${closeAddAccModal}>Annulla</button>
            <button class="button is-primary" ?disabled=${loadingOrg || !list.length} @click=${confirmAddAccreditamento}>
              Continua →
            </button>
          </footer>
        </div>
      </div>
    `;
  }

  // -------------------- FILTER UI --------------------
  function renderTurniFilter(tab, rows) {
    const turni = uniqTurni(rows);
    const slots = uniqSlots(rows);
    const selected = getSelectedFilter(tab);

    return html`
      <div class="field">
        <label class="label is-small">Filtro turni</label>
        <div class="control">
          <div class="select is-small is-fullwidth">
            <select .value=${selected} @change=${(e) => setSelectedFilter(tab, e?.target?.value)}>
              <option value="all">Tutti</option>
              ${turni.length
                ? html`
                    <optgroup label="Solo turno">
                      ${turni.map((t) => html`<option value=${`turno:${t}`}>${t}</option>`)}
                    </optgroup>
                  `
                : null}
              ${slots.length
                ? html`
                    <optgroup label="Turno + servizio">
                      ${slots.map((s) => html`<option value=${`slot:${s}`}>${s}</option>`)}
                    </optgroup>
                  `
                : null}
            </select>
          </div>
        </div>
      </div>
    `;
  }

  function renderOrgFilter(tab, rows) {
    const orgs = uniqOrganizzazioni(rows);
    const selected = getSelectedOrg(tab);
    return html`
      <div class="field">
        <label class="label is-small">Filtro Organizzazione</label>
        <div class="control">
          <div class="select is-small is-fullwidth">
            <select .value=${selected} @change=${(e) => setSelectedOrg(tab, e?.target?.value)}>
              <option value="all">Tutte</option>
              ${orgs.map((o) => html`<option value=${o}>${o}</option>`)}
            </select>
          </div>
        </div>
      </div>
    `;
  }

  // -------------------- RENDER TAB VOLONTARI --------------------
function renderVolontari(rowsRaw) {
  const rows = Array.isArray(rowsRaw) ? rowsRaw : [];

  const f0 = filterRowsByOrg(rows, "volontari");
  const f1 = filterRowsBySelection(f0, "volontari");
  const f2 = filterRowsBySearch(f1, "volontari");

  const deduped = dedupVolontariByCF(f2);

  const getterByKey = {
    cognome: (x) => safeText(getCognome(x.__base)),
    nome: (x) => safeText(getNomeVol(x.__base)),
    organizzazione: (x) => safeText(getOrganizzazione(x.__base)),
    cf: (x) => safeText(x.__cf),
  };

  const sorted = sortRowsStable(deduped, "volontari", getterByKey);

  return html`
    <div class="box">
      <div class="level mb-2">
        <div class="level-left">
          <div>
            <p class="title is-6 mb-0">Volontari accreditati</p>
            <p class="subtitle is-7 mt-1">${sorted.length} unici (per CF)</p>
          </div>
        </div>
        ${renderFiltersRow("volontari", rows)}
      </div>

      ${rows.length === 0
        ? html`<div class="notification is-light">Nessun volontario accreditato.</div>`
        : sorted.length === 0
          ? html`<div class="notification is-warning is-light">Nessun risultato per i filtri correnti.</div>`
          : html`
              <div class="table-container">
                <table class="table is-striped is-hoverable is-fullwidth is-size-7">
                  <thead>
                    <tr>
                      <th>Turni · Servizi</th>
                      ${renderSortTh("volontari", "cognome", "Cognome")}
                      ${renderSortTh("volontari", "nome", "Nome")}
                      <th>Contatti</th>
                      ${renderSortTh("volontari", "cf", "Codice fiscale")}
                      ${renderSortTh("volontari", "organizzazione", "Organizzazione")}
                      <th>Prov.</th>
                      <th>Nascita</th>
                      <th>Note</th>
                    </tr>
                  </thead>

                  <tbody>
                    ${sorted.map((x) => {
                      const r = x.__base;
                      const notes = x.__notes || [];
                      const org = safeText(getOrganizzazione(r));
                      const codOrg = safeText(getCodiceOrganizzazione(r));

                      return html`
                        <tr>
                          <td>
                            <div class="tags">
                              ${(x.__slots || []).map(
                                (s) => html`<span class="tag is-info is-light is-small">${s}</span>`
                              )}
                            </div>
                          </td>
                          <td>${safeText(getCognome(r))}</td>
                          <td>${safeText(getNomeVol(r))}</td>
                          <td>
                            <div>
                              <div>${safeText(getCellulare(r))}</div>
                              <div class="has-text-grey">${safeText(getEmail(r))}</div>
                            </div>
                          </td>
                          <td>${safeText(x.__cf)}</td>
                          <td>
                            <div>${org}</div>
                            <div class="has-text-grey is-size-7">${codOrg !== "—" ? codOrg : ""}</div>
                          </td>
                          <td>${safeText(getProvincia(r))}</td>
                          <td>
                            <div>
                              <div class="has-text-grey">${fmtDateOnly(getDataNascita(r))}</div>
                              <div>${safeText(getLuogoNascita(r))}</div>
                            </div>
                          </td>
                          <td>
                            ${notes.length
                              ? html`
                                  <div class="content" style="margin:0;">
                                    <ul style="margin-top:0;">
                                      ${notes.map((n) => html`<li>${n}</li>`)}
                                    </ul>
                                  </div>
                                `
                              : html`—`}
                          </td>
                        </tr>
                      `;
                    })}
                  </tbody>
                </table>
              </div>
            `}
    </div>
  `;
}

  // -------------------- GENERIC TAB TABLES --------------------
function getColumnsFromRows(rows) {
  const safeRows = Array.isArray(rows) ? rows : [];
  if (!safeRows.length) return [];
  const set = new Set();
  for (const r of safeRows) for (const k of Object.keys(r || {})) set.add(k);

  const HIDE = new Set([
    "__key",
    "__slots",
    "__perSlot",
    "__key_internal",
    "uuid",
    "id",
    "evento",
    "turno",
    "servizio",
    "note"
  ]);

  return Array.from(set).filter((c) => !HIDE.has(c));
}


function dedupGenericByKeyAndAggregateSlots(rows, keyGetter) {
  const map = new Map();

  for (const r of rows || []) {
    const key = safeText(keyGetter(r));
    const slot = getSlotLabel(r);
    const note = String(getNote(r) ?? "").trim(); // usa già il getter robusto

    if (!map.has(key)) map.set(key, { base: r, slots: new Set(), perSlot: new Map() });

    const entry = map.get(key);
    entry.slots.add(slot);

    if (note) {
      const obj = entry.perSlot.get(slot) || {};
      // se più righe stesso slot, tieni la prima non vuota (deterministico)
      if (!obj.note) obj.note = note;
      entry.perSlot.set(slot, obj);
    }
  }

  const out = [];
  for (const [key, v] of map.entries()) {
    out.push({
      ...v.base,
      __slots: Array.from(v.slots).sort((a, b) => a.localeCompare(b)),
      __perSlot: v.perSlot, // Map(slot -> {note})
      __key_internal: key,
    });
  }
  return out;
}


function renderGroupedGeneric(rowsRaw, tab, title, keyGetter) {
  const rows = Array.isArray(rowsRaw) ? rowsRaw : [];

  const f0 = filterRowsByOrg(rows, tab);
  const f1 = filterRowsBySelection(f0, tab);
  const f2 = filterRowsBySearch(f1, tab);

  const deduped = dedupGenericByKeyAndAggregateSlots(f2, keyGetter);

  let columns = getColumnsFromRows(deduped);
  columns = orderColumns(tab, columns);

  const getterByKey = {
    __key_internal: (r) => safeText(r?.__key_internal),
    __noteSummary: (r) => summarizePerSlotText(r?.__perSlot, "note")?.text ?? "",
  };
  for (const c of columns) getterByKey[c] = (r) => safeText(r?.[c]);

  const sorted = sortRowsStable(deduped, tab, getterByKey);

  return html`
    <div class="box">
      <div class="level mb-2">
        <div class="level-left">
          <div>
            <p class="title is-6 mb-0">${title}</p>
            <p class="subtitle is-7 mt-1">${sorted.length} unici (per targa o Id materiale)</p>
          </div>
        </div>
        ${renderFiltersRow(tab, rows)}
      </div>

      ${rows.length === 0
        ? html`<div class="notification is-light">Nessun record.</div>`
        : sorted.length === 0
          ? html`<div class="notification is-warning is-light">Nessun risultato per i filtri correnti.</div>`
          : html`
              <div class="table-container">
                <table class="table is-striped is-hoverable is-fullwidth is-size-7">
                  <thead>
                    <tr>
                      <th>Turni · Servizi</th>
                      ${columns.map((c) => renderSortTh(tab, c, getColumnLabel(tab, c)))}
                      ${renderSortTh(tab, "__noteSummary", "Note (riassunto)")}
                    </tr>
                  </thead>

                  <tbody>
                    ${sorted.map((r) => {
                      const noteSum = summarizePerSlotText(r.__perSlot, "note");
                      return html`
                        <tr>
                          <td>
                            <div class="tags">
                              ${(r.__slots || []).map(
                                (s) => html`<span class="tag is-info is-light is-small">${s}</span>`
                              )}
                            </div>
                          </td>

                          ${columns.map((c) => html`<td>${safeText(r?.[c])}</td>`)}

                          <td title=${noteSum.title || ""}>
                            <div>${noteSum.text}</div>
                            ${noteSum.preview
                              ? html`
                                  <div class="has-text-grey" style="font-size:0.85em; line-height:1.2; margin-top:2px; max-width:260px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                                    ${noteSum.preview}
                                  </div>
                                `
                              : null}
                          </td>
                        </tr>
                      `;
                    })}
                  </tbody>
                </table>
              </div>
            `}
    </div>
  `;
}

  // -------------------- EVENT COMPACT --------------------
  function viewEventCompact() {
    const missingId = !state.eventId;
    if (!state.event) return null;

    const nome = safeText(state.event.nome);
    const di = fmtDateOnly(state.event["data-inizio"]);
    const df = fmtDateOnly(state.event["data-fine"]);
	
	const canEditEvent = !!state.eventId && !!state.event && canUpdateEventi();



    return html`
      <div class="box p-3 mb-3">
        <div class="level">
          <div class="level-left">
            <div>
              <p class="title is-6 mb-1">${nome}</p>
              <p class="is-size-7 has-text-grey" style="display:flex; align-items:center; gap:6px;">
  <i class="ri-calendar-check-line"></i>
  <span>${di} → ${df}</span>
</p>

            </div>
          </div>
<div class="level-right">
  <div style="display:flex; gap:8px; flex-wrap:wrap;">

${canEditEvent
  ? html`
      <button class="button is-warning is-small" @click=${openEditEventModal}>
        Modifica evento
      </button>
    `
  : null}



${canModifyAccreditations()
  ? html`
      <button
        class="button is-primary is-small"
        @click=${openAddAccModal}
      >
        Modifica preaccreditamento
      </button>
    `
  : null}


<button
  class="button is-light is-small"
  ?disabled=${loadingTab || missingId}
  @click=${() => {
    const id = state.eventId;
    if (!id) return;
    window.location.href = `./?dashboard=pre-accreditations-documents&custom=${encodeURIComponent(id)}`;
  }}
>
  Modulistica/esportazioni
</button>

    <!--<button
      class="button is-link is-light is-small"
      ?disabled=${loadingEvent || missingId}
      @click=${() => window.location.reload()}
    >
      Ricarica evento
    </button>-->

  </div>
</div>

        </div>
      </div>
    `;
  }

  // -------------------- VIEW --------------------
  // Behind the "Nuovo evento" window there is nothing to list yet.
  function viewNewEvent() {
    const perms = state.step1.perms?.eventi;
    return html`
      <div class="container">
        ${perms && !perms.create
          ? html`
              <article class="message is-warning">
                <div class="message-body">
                  Solo un amministratore può creare un evento.
                  <a href="./?dashboard=home">Torna agli eventi</a>
                </div>
              </article>
            `
          : null}
        ${renderEditEventModal()}
      </div>
    `;
  }

  function view() {
    if (state.isNew) return viewNewEvent();

    const missingId = !state.eventId;
    const tab = state.activeTab;

    const canEdit = !missingId && !!state.event;

    return html`
        <div class="container">
          <div class="box">
            ${missingId
              ? html`
                  <article class="message is-warning">
                    <div class="message-header"><p>ID evento mancante</p></div>
                    <div class="message-body">Passa l'id in GET: <code>?custom=123</code></div>
                  </article>
                `
              : null}

            ${errorEvent
              ? html`
                  <article class="message is-danger">
                    <div class="message-header"><p>Errore evento</p></div>
                    <div class="message-body">${safeText(errorEvent?.message)}</div>
                  </article>
                `
              : null}

            ${!missingId ? viewEventCompact() : null}

            <div class="tabs is-boxed is-small">
              <ul>
                <li class=${tab === "volontari" ? "is-active" : ""}>
                  <a @click=${() => setTab("volontari")}>Volontari</a>
                </li>
                <li class=${tab === "mezzi" ? "is-active" : ""}>
                  <a @click=${() => setTab("mezzi")}>Mezzi</a>
                </li>
                <li class=${tab === "materiali" ? "is-active" : ""}>
                  <a @click=${() => setTab("materiali")}>Materiali</a>
                </li>
              </ul>
            </div>


            ${errorTab
              ? html`
                  <article class="message is-danger">
                    <div class="message-header"><p>Errore tab</p></div>
                    <div class="message-body">${safeText(errorTab?.message)}</div>
                  </article>
                `
              : null}

            ${loadingTab ? html`<div class="notification is-info is-light">Caricamento dati...</div>` : null}

            ${!loadingTab && !missingId
              ? html`
                  ${tab === "volontari"
                    ? renderVolontari(state.volontariEvento)
                    : tab === "mezzi"
                      ? renderGroupedGeneric(state.mezziEvento, "mezzi", "Mezzi accreditati", (r) => r?.targa ?? r?.TARGA ?? r?.["targa"])
                      : renderGroupedGeneric(
                          state.materialiEvento,
                          "materiali",
                          "Materiali accreditati",
                          (r) => r?.["id-materiale"] ?? r?.idMateriale ?? r?.id ?? r?.ID
                        )}
                `
              : null}

            ${renderAddAccModal()}
			
			${renderEditEventModal()}
          </div>
        </div>
    `;
  }


  // -------------------- BOOT FETCH --------------------
  if (state.isNew && !state.step1.newStarted) {
    state.step1.newStarted = true;
    openNewEventModal();
  }
  if (state.eventId && !state.event && !loadingEvent) fetchEvent();
  if (state.eventId && !loadingTab) fetchTabData(state.activeTab);

  // carico permessi eventi una sola volta (cache)
if (state.eventId && !state.step1.perms?.eventi && !state.step1.loadingPerms?.eventi) {
  ensureTablePerms("eventi");
}


  return view();
}
