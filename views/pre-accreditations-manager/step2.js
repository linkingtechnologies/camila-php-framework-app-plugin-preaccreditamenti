// ./views/pre-accreditations-manager/step2.js
export async function Step2(props) {
  const { state, client, goTo, html, render, root } = props;

  // -------------------- BOOT STATE --------------------
  state.step2 ||= {};
  state.step2.activeTab ||= "volontari";
  state.step2.search ||= { volontari: "", mezzi: "", materiali: "" };
  state.step2.data ||= { volontari: null, mezzi: null, materiali: null };
  state.step2.acc ||= { volontari: null, mezzi: null, materiali: null, loaded: false, loadedKey: null };
  state.step2._booted ||= false;

  state.step2.onlyAcc ||= { volontari: false, mezzi: false, materiali: false };
  state.step2.highlightAcc = state.step2.highlightAcc !== false; // default true
  state.step2.lastSync ||= null;
  
  state.step2.onlyMyOrg ||= { mezzi: false, materiali: false }; // default: FALSE => mostra tutti
  
  state.step2.onlyMyOrg ||= {
    mezzi: false,
    materiali: false
};


  
  

  // ✅ fallback robusto: se editOrg manca, prova da selectedOrgByTab
  if (!state.editOrg || state.editOrg === "all") {
    const cand = state.selectedOrgByTab?.volontari;
    if (cand && cand !== "all") state.editOrg = cand;
  }

  const orgName = state.editOrg || null;
  const orgCode = state.editOrgCode || null;

  state.accreditationDraft ||= {};

  if (!orgName || !state.event) {
    return html`
      <section class="section pt-4">
        <div class="container">
          <article class="message is-warning">
            <div class="message-header"><p>Step 2 non disponibile</p></div>
            <div class="message-body">
              Serve evento caricato e organizzazione selezionata.
              <div class="mt-3">
                <button class="button is-light is-small" @click=${() => window.location.reload()}>← Torna allo step 1</button>
              </div>
            </div>
          </article>
        </div>
      </section>
    `;
  }

  let loading = false;
  let error = null;

  let saving = false;
  let errorSave = null;

  // -------------------- FIELD MAPPING (CHIARO IN SORGENTE) --------------------
  const ACC_CONFIG = {
    volontari: {
      masterTable: "db-volontari",
      accTable: "volontari-evento",
      keyField: "codice-fiscale",
      accKey: (rec) =>
        `${String(rec["codice-fiscale"] || "").trim().toUpperCase()}||${String(rec.turno || "").trim()}`,
      masterCopy: [
        "cognome",
        "nome",
        "provincia",
        "data-di-nascita",
        "luogo-di-nascita",
        "cellulare",
        "email",
        "organizzazione",
        "codice-organizzazione",
      ],
      turnExtraEditable: [
        "note",
        "benefici-di-legge",
        "n-giorni-benefici-di-legge",
        "pernottamento",
        "pranzo",
        "cena",
        "intolleranze",
        "luogo-di-nascita",
        "cellulare",
        "email",
      ],
      always: (meta, turno, servizioLabel) => ({
        evento: meta.evento,
        organizzazione: meta.organizzazione,
        ...(meta["codice-organizzazione"] ? { "codice-organizzazione": meta["codice-organizzazione"] } : {}),
        turno,
        servizio: servizioLabel,
      }),
    },

    mezzi: {
      masterTable: "db-mezzi",
      accTable: "mezzi-evento",
      keyField: "targa",
      accKey: (rec) => `${String(rec.targa || "").trim().toUpperCase()}||${String(rec.turno || "").trim()}`,
      masterCopy: ["marca", "modello", "provincia", "codice-inventario", "categoria", "tipologia"],
      turnExtraEditable: ["note"],
      always: (meta, turno, servizioLabel) => ({
        evento: meta.evento,
        organizzazione: meta.organizzazione,
        ...(meta["codice-organizzazione"] ? { "codice-organizzazione": meta["codice-organizzazione"] } : {}),
        turno,
        servizio: servizioLabel,
      }),
    },

    materiali: {
      masterTable: "db-materiali",
      accTable: "materiali-evento",
      keyField: "id-materiale",
      accKey: (rec) => `${String(rec["id-materiale"] || "").trim()}||${String(rec.turno || "").trim()}`,
      // campi "display" vengono dal master, extra editabile per turno solo note-ulteriori
      masterCopy: [
        "id-materiale",
        "provincia",
        "codice-inventario",
        "categoria",
        "tipologia",
        "note",
        "marca",
        "modello",
        "codice-organizzazione",
        "proprietario",
      ],
      turnExtraEditable: ["note-ulteriori"],
      always: (meta, turno, servizioLabel) => ({
        evento: meta.evento,
        organizzazione: meta.organizzazione,
        ...(meta["codice-organizzazione"] ? { "codice-organizzazione": meta["codice-organizzazione"] } : {}),
        turno,
        servizio: servizioLabel,
      }),
    },
  };

  // -------------------- UTILS --------------------
  function safeText(v) {
    if (v === null || v === undefined) return "—";
    if (typeof v === "object") {
      try {
        const s = JSON.stringify(v);
        return s && s !== "{}" ? s : "—";
      } catch {
        return String(v);
      }
    }
    const s = String(v);
    return s.trim() ? s : "—";
  }

  function normalizeListResponse(res) {
    const candidates = [
      res?.records,
      res?.data?.records,
      res?.data?.items,
      res?.data?.rows,
      res?.items,
      res?.rows,
      res?.data,
      res,
    ];
    for (const c of candidates) if (Array.isArray(c)) return c;
    return [];
  }

  function parseCsv(v) {
    if (!v) return [];
    return String(v)
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
  }

  function normalizeToken(s) {
    return String(s ?? "").trim().replace(/\s+/g, " ");
  }

  function normalizeServiceValue(s) {
    return normalizeToken(s).toLowerCase();
  }

  function normalizeTurnoValue(s) {
    return normalizeToken(s).toLowerCase();
  }

  function normalizeKeyByTab(tab, raw) {
    const s = String(raw ?? "").trim();
    if (!s) return "";
    if (tab === "volontari") return s.toUpperCase();
    if (tab === "mezzi") return s.toUpperCase();
    return s;
  }

  function getEventName() {
    return state.event?.nome ?? state.event?.evento ?? state.event?.["nome"] ?? state.event?.["evento"] ?? null;
  }

  function getTurni() {
    return parseCsv(state.event?.turni ?? state.event?.["turni"]);
  }

  function getTurniInfo() {
    const raw = getTurni();
    const map = new Map();
    for (const t of raw) {
      const v = normalizeTurnoValue(t);
      if (v && !map.has(v)) map.set(v, normalizeToken(t));
    }
    return { list: raw.map((t) => normalizeToken(t)), map };
  }

  function resolveTurno(turnoRaw) {
    const { map } = getTurniInfo();
    const v = normalizeTurnoValue(turnoRaw || "");
    if (!v) return "";
    return map.get(v) || normalizeToken(turnoRaw || "");
  }

  function getServiziInfo() {
    const raw = parseCsv(state.event?.servizi ?? state.event?.["servizi"]);
    const map = new Map();
    for (const s of raw) {
      const v = normalizeServiceValue(s);
      if (!v) continue;
      if (!map.has(v)) map.set(v, normalizeToken(s));
    }
    const list = Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
    return { list, map };
  }

  function resolveService(servizioRaw) {
    const serviziInfo = getServiziInfo();
    const value = normalizeServiceValue(servizioRaw || "");
    if (!value) return { value: "", label: "", out: false };
    const canonical = serviziInfo.map.get(value);
    if (canonical) return { value, label: canonical, out: false };
    return { value, label: normalizeToken(servizioRaw || value), out: true };
  }

  // -------------------- EVENT PARAM: extra fields CSV --------------------
  // fonte: tabella eventi (state.event)
  // comportamento:
  // - se mancante o vuoto => mostra TUTTI i turnExtraEditable (fallback)
  // - se valorizzato => mostra SOLO i campi presenti nel CSV
  function getEventExtraFieldsCsvRaw() {
    return (
      state.event?.["informazioni aggiuntive"] ??
      state.event?.["informazioni-aggiuntive"] ??
      state.event?.informazioniAggiuntive ??
      null
    );
  }

  function normalizeExtraKey(k) {
    return String(k ?? "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ")
      .replace(/_/g, "-");
  }

  function getEnabledExtraSet() {
    const raw = getEventExtraFieldsCsvRaw();
    const list = parseCsv(raw);
    if (!list.length) return null; // null => fallback "tutto visibile"
    return new Set(list.map(normalizeExtraKey));
  }

  function isExtraEnabled(extraSetOrNull, fieldKey) {
    if (!extraSetOrNull) return true;
    return extraSetOrNull.has(normalizeExtraKey(fieldKey));
  }

  function setSearch(tab, val) {
    state.step2.search[tab] = val ?? "";
    render(view(), root);
  }

  function getSearch(tab) {
    return (state.step2.search?.[tab] ?? "").trim().toLowerCase();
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

  function chunk(array, size) {
    const out = [];
    for (let i = 0; i < array.length; i += size) out.push(array.slice(i, i + size));
    return out;
  }

  async function runBatched(tasks, batchSize = 10) {
    for (const group of chunk(tasks, batchSize)) {
      await Promise.all(group.map((fn) => fn()));
    }
  }

  function stableStringify(obj) {
    const seen = new WeakSet();
    const sortKeys = (x) => {
      if (x === null || x === undefined) return x;
      if (typeof x !== "object") return x;
      if (seen.has(x)) return null;
      seen.add(x);

      if (Array.isArray(x)) return x.map(sortKeys);
      const keys = Object.keys(x).sort((a, b) => a.localeCompare(b));
      const out = {};
      for (const k of keys) out[k] = sortKeys(x[k]);
      return out;
    };
    return JSON.stringify(sortKeys(obj));
  }

  // -------------------- KEYED LOADING (FIX ORG SWITCH) --------------------
  function getLoadedKey() {
    return `${String(getEventName() || "").trim()}||${String(orgName || "").trim()}`;
  }
  const wantedLoadedKey = getLoadedKey();

  if (state.step2.acc.loadedKey && state.step2.acc.loadedKey !== wantedLoadedKey) {
    state.step2.data = { volontari: null, mezzi: null, materiali: null };
    state.step2.acc = { volontari: null, mezzi: null, materiali: null, loaded: false, loadedKey: null };
  }
  state.step2.acc.loadedKey = wantedLoadedKey;

  // -------------------- MASTER GETTERS --------------------
  function getOrganizzazione(r) {
    return r?.["organizzazione"] ?? null;
  }
  function getCodiceOrganizzazione(r) {
    return r?.["codice-organizzazione"] ?? null;
  }
  function getCF(r) {
    return r?.["codice-fiscale"] ?? r?.["CODICE FISCALE"] ?? r?.codiceFiscale ?? r?.codice_fiscale ?? null;
  }
  function getCognome(r) {
    return r?.cognome ?? r?.COGNOME ?? r?.["cognome"] ?? r?.["COGNOME"] ?? null;
  }
  function getNome(r) {
    return r?.nome ?? r?.NOME ?? r?.["nome"] ?? r?.["NOME"] ?? null;
  }
  function getProvincia(r) {
    return r?.provincia ?? r?.PROV ?? r?.prov ?? r?.["provincia"] ?? null;
  }
  function getDataNascita(r) {
    return r?.["data-di-nascita"] ?? r?.["DATA DI NASCITA"] ?? r?.data_nascita ?? null;
  }
  function getLuogoNascita(r) {
    return r?.["luogo-di-nascita"] ?? r?.["LUOGO DI NASCITA"] ?? r?.luogo_nascita ?? null;
  }
  function getCellulare(r) {
    return r?.cellulare ?? r?.CELLULARE ?? r?.["cellulare"] ?? null;
  }
  function getEmail(r) {
    return r?.email ?? r?.EMAIL ?? r?.["email"] ?? null;
  }

  function getTarga(r) {
    return r?.targa ?? r?.TARGA ?? r?.["targa"] ?? r?.["TARGA"] ?? null;
  }
  function getMarca(r) {
    return r?.marca ?? r?.MARCA ?? r?.["marca"] ?? r?.["MARCA"] ?? null;
  }
  function getModello(r) {
    return r?.modello ?? r?.MODELLO ?? r?.["modello"] ?? r?.["MODELLO"] ?? null;
  }
  function getProvMezzo(r) {
    return r?.provincia ?? r?.PROVINCIA ?? r?.prov ?? r?.PROV ?? null;
  }
  function getCodInv(r) {
    return r?.["codice-inventario"] ?? r?.codiceInventario ?? r?.codice_inventario ?? null;
  }
  function getCategoria(r) {
    return r?.categoria ?? r?.CATEGORIA ?? null;
  }
  function getTipologia(r) {
    return r?.tipologia ?? r?.TIPOLOGIA ?? null;
  }

  function getMaterialeId(r) {
    return r?.["id-materiale"] ?? r?.idMateriale ?? r?.id ?? r?.ID ?? r?.uuid ?? r?.UUID ?? null;
  }
  function getMaterialeLabel(r) {
    return safeText(
      r?.descrizione ?? r?.DESCRIZIONE ?? r?.nome ?? r?.NOME ?? r?.codice ?? r?.CODICE ?? getMaterialeId(r)
    );
  }

  // -------------------- DRAFT --------------------
  function ensureDraft() {
    state.accreditationDraft[orgName] ||= {
      meta: {
        evento: getEventName(),
        organizzazione: orgName,
        "codice-organizzazione": orgCode || null,
      },
      volontari: {},
      mezzi: {},
      materiali: {},
    };

    const d = state.accreditationDraft[orgName];
    d.meta.evento = getEventName();
    d.meta.organizzazione = orgName;
    d.meta["codice-organizzazione"] = orgCode || d.meta["codice-organizzazione"] || null;
    return d;
  }

  function ensureEntry(tab, keyRaw) {
    const key = normalizeKeyByTab(tab, keyRaw);
    const d = ensureDraft();
    d[tab] ||= {};
    d[tab][key] ||= { base: null, turni: {} };
    d[tab][key].turni ||= {};
    return d[tab][key];
  }

  function attachBase(tab, keyRaw, base) {
    const key = normalizeKeyByTab(tab, keyRaw);
    const entry = ensureEntry(tab, key);
    entry.base ||= base;
  }

  function prefillVolontarioTurnoFromBase(entry, turno) {
    if (!entry || !entry.base) return;
    if (!entry.turni || !entry.turni[turno]) return;
    const t = entry.turni[turno];

    const baseCell = getCellulare(entry.base);
    const baseEmail = getEmail(entry.base);
    const baseLuogo = getLuogoNascita(entry.base);

    if ((t.cellulare ?? "") === "" && baseCell) t.cellulare = String(baseCell);
    if ((t.email ?? "") === "" && baseEmail) t.email = String(baseEmail);
    if ((t["luogo-di-nascita"] ?? "") === "" && baseLuogo) t["luogo-di-nascita"] = String(baseLuogo);
  }

  // -------------------- PRE-ACC HELPERS --------------------
  function isPreAccredited(tab, keyRaw) {
    const key = normalizeKeyByTab(tab, keyRaw);
    const d = ensureDraft();
    const entry = d?.[tab]?.[key];
    if (!entry) return false;
    const t = entry.turni || {};
    return Object.keys(t).some((turno) => (t[turno]?.servizioValue || "").trim());
  }

  // -------------------- DIFF/COMPARE --------------------
  function stripForCompare(r) {
    const x = { ...(r || {}) };
    delete x.id;
    delete x.ID;
    delete x.uuid;
    delete x.UUID;
    return x;
  }
  function samePayload(existingRow, desiredRow) {
    return stableStringify(stripForCompare(existingRow)) === stableStringify(stripForCompare(desiredRow));
  }

  // -------------------- VALIDATION --------------------
  function validateDraft() {
    const turni = getTurni();
    const serviziInfo = getServiziInfo();
    if (!turni.length) return { ok: false, msg: "Evento: campo 'turni' vuoto o non valido." };
    if (!serviziInfo.list.length) return { ok: false, msg: "Evento: campo 'servizi' vuoto o non valido." };

    const d = ensureDraft();

    const checkTab = (tab) => {
      const bucket = d[tab] || {};
      for (const key of Object.keys(bucket)) {
        const tmap = bucket[key]?.turni || {};
        for (const turno of Object.keys(tmap)) {
          const o = tmap[turno] || {};
          if (!(o.servizioValue || "").trim()) {
            return { ok: false, msg: `Servizio obbligatorio mancante: ${tab} "${key}" turno "${turno}".` };
          }
        }
      }
      return { ok: true };
    };

    for (const tab of ["volontari", "mezzi", "materiali"]) {
      const v = checkTab(tab);
      if (!v.ok) return v;
    }
    return { ok: true };
  }

  // -------------------- BUILD DESIRED RECORDS --------------------
  function buildDesiredRecordsFor(tab) {
    const cfg = ACC_CONFIG[tab];
    const d = ensureDraft();
    const meta = d.meta;

    const serviziInfo = getServiziInfo();
    const serviziMap = serviziInfo.map;

    const bucket = d[tab] || {};
    const out = [];

    for (const key of Object.keys(bucket)) {
      const entry = bucket[key];
      const base = entry?.base || {};
      const turniObj = entry?.turni || {};

      for (const turno of Object.keys(turniObj)) {
        const t = turniObj[turno] || {};
        const servizioValue = String(t.servizioValue || "").trim();
        if (!servizioValue) continue;

        const servizioLabel = serviziMap.get(servizioValue) || normalizeToken(t.servizioLabel || "") || servizioValue;

        const rec = {
          ...cfg.always(meta, turno, servizioLabel),
        };

        if (tab === "volontari") rec[cfg.keyField] = key;
        if (tab === "mezzi") rec.targa = key;
        if (tab === "materiali") rec[cfg.keyField] = key;

        for (const f of cfg.masterCopy || []) {
          const v = base?.[f];
          if (v !== undefined && v !== null && String(v).trim() !== "") rec[f] = v;
        }

        for (const f of cfg.turnExtraEditable || []) {
          const v = t?.[f];
          if (v !== undefined && v !== null && String(v).trim() !== "") rec[f] = v;
        }

        out.push(rec);
      }
    }

    return out;
  }

  // -------------------- SYNC --------------------
  async function syncAccTable(tab) {
    const cfg = ACC_CONFIG[tab];
    const d = ensureDraft();
    const meta = d.meta;

    const existing = normalizeListResponse(
      await client.table(cfg.accTable).list({
        filters: [client.filter("evento", "eq", meta.evento), client.filter("organizzazione", "eq", meta.organizzazione)],
      })
    );

    const desired = buildDesiredRecordsFor(tab);

    const exMap = new Map();
    for (const r of existing) exMap.set(cfg.accKey(r), r);

    const desMap = new Map();
    for (const r of desired) desMap.set(cfg.accKey(r), r);

    const tasksRemove = [];
    const tasksCreate = [];
    const tasksUpdate = [];

    for (const [k, r] of exMap.entries()) {
      if (!desMap.has(k)) {
        const recId = r?.id ?? r?.ID;
        if (recId !== null && recId !== undefined) tasksRemove.push(() => client.table(cfg.accTable).remove(recId));
      }
    }

    for (const [k, r] of desMap.entries()) {
      if (!exMap.has(k)) {
        tasksCreate.push(() => client.table(cfg.accTable).create(r));
      } else {
        const current = exMap.get(k);
        const recId = current?.id ?? current?.ID;
        if (recId !== null && recId !== undefined && !samePayload(current, r)) {
          tasksUpdate.push(() => client.table(cfg.accTable).update(recId, r));
        }
      }
    }

    await runBatched(tasksRemove, 10);
    await runBatched(tasksCreate, 10);
    await runBatched(tasksUpdate, 10);

    return { removed: tasksRemove.length, created: tasksCreate.length, updated: tasksUpdate.length };
  }

  // -------------------- LOAD EXISTING ACCREDITAMENTI -> DRAFT --------------------
  function readAccField(r, key) {
    if (!r || !key) return null;

    if (r[key] !== undefined) return r[key];

    const up = String(key).toUpperCase();
    if (r[up] !== undefined) return r[up];

    const norm = (k) =>
      String(k ?? "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/_/g, "-");

    const target = norm(key);
    for (const k of Object.keys(r)) {
      if (norm(k) === target) return r[k];
    }
    return null;
  }

  function draftUpsert(tab, keyRaw, turnoRaw, servizioRaw, extraObj) {
    const cfg = ACC_CONFIG[tab];
    const key = normalizeKeyByTab(tab, keyRaw);
    if (!key) return;

    const entry = ensureEntry(tab, key);
    entry.turni ||= {};

    const turno = resolveTurno(turnoRaw);
    if (!turno) return;

    entry.turni[turno] ||= { servizioValue: "", servizioLabel: "" };

    const resolved = resolveService(servizioRaw);
    entry.turni[turno].servizioValue = resolved.value;
    entry.turni[turno].servizioLabel = resolved.label;

    if (extraObj && typeof extraObj === "object") {
      const allowed = new Set(cfg.turnExtraEditable || []);
      for (const k of Object.keys(extraObj)) {
        if (allowed.has(k)) {
          const vv = extraObj[k];
          if (vv !== undefined && vv !== null && String(vv).trim() !== "") entry.turni[turno][k] = vv;
        }
      }
    }
  }

  async function fetchExistingAccreditamentiAndHydrateDraft() {
    const d = ensureDraft();
    const meta = d.meta;

    const pull = async (tableName) => {
      const res = await client.table(tableName).list({
        filters: [client.filter("evento", "eq", meta.evento), client.filter("organizzazione", "eq", meta.organizzazione)],
      });
      return normalizeListResponse(res);
    };

    const [volAcc, mezAcc, matAcc] = await Promise.all([
      pull(ACC_CONFIG.volontari.accTable),
      pull(ACC_CONFIG.mezzi.accTable),
      pull(ACC_CONFIG.materiali.accTable),
    ]);

    state.step2.acc.volontari = volAcc;
    state.step2.acc.mezzi = mezAcc;
    state.step2.acc.materiali = matAcc;

    for (const r of volAcc) {
      const cf = readAccField(r, "codice-fiscale");
      const turno = readAccField(r, "turno");
      const servizio = readAccField(r, "servizio");
      const extra = {};
      for (const f of ACC_CONFIG.volontari.turnExtraEditable) extra[f] = readAccField(r, f);
      draftUpsert("volontari", cf, turno, servizio, extra);
    }

    for (const r of mezAcc) {
      const targa = readAccField(r, "targa");
      const turno = readAccField(r, "turno");
      const servizio = readAccField(r, "servizio");
      const extra = { note: readAccField(r, "note") };
      draftUpsert("mezzi", targa, turno, servizio, extra);
    }

    for (const r of matAcc) {
      const mid = readAccField(r, "id-materiale");
      const turno = readAccField(r, "turno");
      const servizio = readAccField(r, "servizio");
      const extra = { "note-ulteriori": readAccField(r, "note-ulteriori") };
      draftUpsert("materiali", mid, turno, servizio, extra);
    }

    state.step2.acc.loaded = true;
    state.step2.acc.loadedKey = wantedLoadedKey;
  }

  // -------------------- LOAD MASTER (SORTING) --------------------
  function sortMasterRows(tab, rows) {
    const arr = Array.isArray(rows) ? rows.slice() : [];
    if (tab === "volontari") {
      arr.sort((a, b) => {
        const ac = safeText(getCognome(a));
        const bc = safeText(getCognome(b));
        const c = ac.localeCompare(bc);
        if (c !== 0) return c;
        const an = safeText(getNome(a));
        const bn = safeText(getNome(b));
        return an.localeCompare(bn);
      });
      return arr;
    }

    if (tab === "mezzi") {
      arr.sort((a, b) => {
        const am = safeText(getMarca(a));
        const bm = safeText(getMarca(b));
        const c1 = am.localeCompare(bm);
        if (c1 !== 0) return c1;
        const amo = safeText(getModello(a));
        const bmo = safeText(getModello(b));
        const c2 = amo.localeCompare(bmo);
        if (c2 !== 0) return c2;
        const at = safeText(getTarga(a));
        const bt = safeText(getTarga(b));
        return at.localeCompare(bt);
      });
      return arr;
    }

    arr.sort((a, b) => getMaterialeLabel(a).localeCompare(getMaterialeLabel(b)));
    return arr;
  }

async function fetchMaster(tab) {
  const cfg = ACC_CONFIG[tab];
  const d = ensureDraft();
  const meta = d.meta;

  // ---------------- VOLONTARI ----------------
  // Sempre filtrati per organizzazione
  if (tab === "volontari") {
    const res = await client.table(cfg.masterTable).list({
      filters: [client.filter("organizzazione", "eq", meta.organizzazione)],
    });

    return sortMasterRows("volontari", normalizeListResponse(res));
  }

  // ---------------- MEZZI ----------------
  // Default: tutti
  // Flag: onlyMyOrg.mezzi → filtra per org
  if (tab === "mezzi") {
    const onlyMine = !!state.step2.onlyMyOrg?.mezzi;

    const res = await client.table(cfg.masterTable).list(
      onlyMine
        ? { filters: [client.filter("organizzazione", "eq", meta.organizzazione)] }
        : {}
    );

    return sortMasterRows("mezzi", normalizeListResponse(res));
  }

  // ---------------- MATERIALI ----------------
  // Default: tutti
  // Flag: onlyMyOrg.materiali → filtra per org
  if (tab === "materiali") {
    const onlyMine = !!state.step2.onlyMyOrg?.materiali;

    const res = await client.table(cfg.masterTable).list(
      onlyMine
        ? { filters: [client.filter("organizzazione", "eq", meta.organizzazione)] }
        : {}
    );

    return sortMasterRows("materiali", normalizeListResponse(res));
  }

  return [];
}


  async function fetchIfNeeded(tab) {
    if (Array.isArray(state.step2.data[tab])) return;

    loading = true;
    error = null;
    render(view(), root);

    try {
      ensureDraft();

      if (!state.step2.acc.loaded || state.step2.acc.loadedKey !== wantedLoadedKey) {
        state.step2.acc.loaded = false;
        await fetchExistingAccreditamentiAndHydrateDraft();
      }

      const rows = await fetchMaster(tab);
      state.step2.data[tab] = rows;

      for (const r of rows) {
        if (tab === "volontari") {
          const cf = normalizeKeyByTab("volontari", getCF(r));
          if (cf) attachBase("volontari", cf, r);
        } else if (tab === "mezzi") {
          const t = normalizeKeyByTab("mezzi", getTarga(r));
          if (t) attachBase("mezzi", t, r);
        } else {
          const mid = normalizeKeyByTab("materiali", getMaterialeId(r));
          if (mid) attachBase("materiali", mid, r);
        }
      }
    } catch (e) {
      error = e;
      state.step2.data[tab] = [];
    } finally {
      loading = false;
      render(view(), root);
    }
  }

  // -------------------- RENDER HELPERS --------------------
  function renderYesNoSelect(label, value, onChange, disabled) {
    const v = value === "SI" || value === "NO" ? value : "";
    return html`
      <div class="field">
        <label class="label is-small">${label}</label>
        <div class="control">
          <div class="select is-small is-fullwidth">
            <select .value=${v} ?disabled=${disabled} @change=${(e) => onChange(e?.target?.value)}>
              <option value="">—</option>
              <option value="SI">SI</option>
              <option value="NO">NO</option>
            </select>
          </div>
        </div>
      </div>
    `;
  }

  function renderSearchBox(tab) {
    const v = state.step2.search?.[tab] ?? "";
    return html`
      <div class="field">
        <div class="control">
          <input
            class="input is-small"
            type="text"
            .value=${v}
            placeholder="Cerca..."
            ?disabled=${loading || saving}
            @input=${(e) => setSearch(tab, e?.target?.value)}
          />
        </div>
      </div>
    `;
  }

  function renderQuickFilters(tab) {
    return html`
      <div class="field mt-2">
        <label class="checkbox is-size-7">
          <input
            type="checkbox"
            .checked=${!!state.step2.onlyAcc[tab]}
            ?disabled=${loading || saving}
            @change=${(e) => {
              state.step2.onlyAcc[tab] = !!e?.target?.checked;
              render(view(), root);
            }}
          />
          <span class="ml-2">Solo preaccreditati</span>
        </label>
      </div>
      <div class="field mt-2">
        <label class="checkbox is-size-7">
          <input
            type="checkbox"
            .checked=${!!state.step2.highlightAcc}
            ?disabled=${loading || saving}
            @change=${(e) => {
              state.step2.highlightAcc = !!e?.target?.checked;
              render(view(), root);
            }}
          />
          <span class="ml-2">Evidenzia preaccreditati</span>
        </label>
      </div>
	  ${(tab === "mezzi" || tab === "materiali") ? html`
  <div class="field mt-2">
    <label class="checkbox is-size-7">
      <input
        type="checkbox"
        .checked=${!!state.step2.onlyMyOrg?.[tab]}
        ?disabled=${loading || saving}
        @change=${(e) => {
          state.step2.onlyMyOrg[tab] = !!e?.target?.checked;

          // forza reload dati master per il tab corrente
          state.step2.data[tab] = null;

          render(view(), root);
          fetchIfNeeded(tab);
        }}
      />
      <span class="ml-2">Solo mia organizzazione</span>
    </label>
  </div>
` : null}

    `;
  }

  // -------------------- TURN EDITOR --------------------
  function renderTurnEditor(tab, keyRaw) {
    const key = normalizeKeyByTab(tab, keyRaw);
    const turni = getTurniInfo().list;

    const serviziInfo = getServiziInfo();
    const servizi = serviziInfo.list;

    const extraEnabledSet = getEnabledExtraSet(); // ✅ per-evento

    const disabled = loading || saving;
    const entry = ensureEntry(tab, key);

    return html`
      <div style="display:flex; flex-direction:column; gap:10px;">
        ${turni.map((turno) => {
          const selected = Object.prototype.hasOwnProperty.call(entry.turni, turno);
          const obj = selected ? entry.turni[turno] : null;

          const currentValue = selected ? normalizeServiceValue(obj?.servizioValue || obj?.servizioLabel || "") : "";
          const hasCurrentInList = currentValue ? servizi.some((s) => s.value === currentValue) : true;

          return html`
            <div class="box p-2" style="margin:0;">
              <div class="level is-mobile" style="margin:0;">
                <div class="level-left" style="gap:10px; align-items:center;">
                  <label class="checkbox is-size-7">
                    <input
                      type="checkbox"
                      .checked=${selected}
                      ?disabled=${disabled}
                      @change=${(e) => {
                        const checked = !!e?.target?.checked;
                        if (!checked) {
                          delete entry.turni[turno];
                        } else {
                          entry.turni[turno] = entry.turni[turno] || { servizioValue: "", servizioLabel: "" };

                          const cur = entry.turni[turno];
                          if (!String(cur.servizioValue || "").trim() && String(cur.servizioLabel || "").trim()) {
                            const resolved = resolveService(cur.servizioLabel);
                            cur.servizioValue = resolved.value;
                            cur.servizioLabel = resolved.label;
                          }

                          if (tab === "volontari") prefillVolontarioTurnoFromBase(entry, turno);
                        }
                        render(view(), root);
                      }}
                    />
                    <span class="ml-2"><strong>${turno}</strong></span>
                  </label>
                </div>

                <div class="level-right" style="min-width: 280px;">
                  <div class="field" style="margin:0; width:100%;">
                    <div class="control">
                      <div class="select is-small is-fullwidth">
                        <select
                          ?disabled=${disabled || !selected}
                          @change=${(e) => {
                            const raw = String(e?.target?.value || "");
                            if (!Object.prototype.hasOwnProperty.call(entry.turni, turno)) return;
                            const v = normalizeServiceValue(raw);
                            entry.turni[turno].servizioValue = v;
                            entry.turni[turno].servizioLabel = serviziInfo.map.get(v) || normalizeToken(raw) || "";
                            render(view(), root);
                          }}
                        >
                          <option value="" ?selected=${!currentValue}>Seleziona servizio…</option>

                          ${!hasCurrentInList && currentValue
                            ? html`<option value=${currentValue} ?selected=${true}>
                                ${safeText(obj?.servizioLabel || obj?.servizioValue)} (fuori elenco)
                              </option>`
                            : null}

                          ${servizi.map(
                            (s) => html`<option value=${s.value} ?selected=${s.value === currentValue}>${s.label}</option>`
                          )}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              ${selected && !(currentValue || "").trim()
                ? html`<p class="help is-danger is-size-7 mt-1">Servizio obbligatorio per questo turno.</p>`
                : null}

              <!-- ✅ MEZZI: solo NOTE editabile (se abilitata dall'evento) -->
              ${tab === "mezzi" && selected && isExtraEnabled(extraEnabledSet, "note")
                ? html`
                    <div class="box p-2 mt-2" style="margin:0;">
                      <div class="field">
                        <label class="label is-small">Note</label>
                        <div class="control">
                          <textarea
                            class="textarea is-small"
                            rows="2"
                            .value=${String(obj?.note ?? "")}
                            ?disabled=${disabled}
                            @input=${(e) => {
                              entry.turni[turno].note = e?.target?.value ?? "";
                              render(view(), root);
                            }}
                          ></textarea>
                        </div>
                      </div>
                    </div>
                  `
                : null}

              <!-- ✅ MATERIALI: solo NOTE-ULTERIORI editabile (se abilitata dall'evento) -->
              ${tab === "materiali" && selected && isExtraEnabled(extraEnabledSet, "note-ulteriori")
                ? html`
                    <div class="box p-2 mt-2" style="margin:0;">
                      <div class="field">
                        <label class="label is-small">Note ulteriori</label>
                        <div class="control">
                          <textarea
                            class="textarea is-small"
                            rows="2"
                            .value=${String(obj?.["note-ulteriori"] ?? "")}
                            ?disabled=${disabled}
                            @input=${(e) => {
                              entry.turni[turno]["note-ulteriori"] = e?.target?.value ?? "";
                              render(view(), root);
                            }}
                          ></textarea>
                        </div>
                      </div>
                    </div>
                  `
                : null}

              <!-- ✅ VOLONTARI: campi extra renderizzati SOLO se abilitati dall'evento -->
              ${tab === "volontari" && selected
                ? html`
                    <div class="box p-2 mt-2" style="margin:0;">
                      <div class="columns is-variable is-2 is-multiline">
                        ${isExtraEnabled(extraEnabledSet, "benefici-di-legge")
                          ? html`
                              <div class="column is-4">
                                ${renderYesNoSelect(
                                  "Benefici di legge",
                                  obj?.["benefici-di-legge"],
                                  (v) => {
                                    entry.turni[turno]["benefici-di-legge"] = v;
                                    render(view(), root);
                                  },
                                  disabled
                                )}
                              </div>
                            `
                          : null}

                        ${isExtraEnabled(extraEnabledSet, "n-giorni-benefici-di-legge")
                          ? html`
                              <div class="column is-4">
                                <div class="field">
                                  <label class="label is-small">N° giorni benefici</label>
                                  <div class="control">
                                    <input
                                      class="input is-small"
                                      type="number"
                                      min="0"
                                      .value=${String(obj?.["n-giorni-benefici-di-legge"] ?? "")}
                                      ?disabled=${disabled}
                                      @input=${(e) => {
                                        entry.turni[turno]["n-giorni-benefici-di-legge"] = e?.target?.value ?? "";
                                        render(view(), root);
                                      }}
                                    />
                                  </div>
                                </div>
                              </div>
                            `
                          : null}

                        ${isExtraEnabled(extraEnabledSet, "pernottamento")
                          ? html`
                              <div class="column is-4">
                                ${renderYesNoSelect("Pernottamento", obj?.pernottamento, (v) => {
                                  entry.turni[turno].pernottamento = v;
                                  render(view(), root);
                                }, disabled)}
                              </div>
                            `
                          : null}

                        ${isExtraEnabled(extraEnabledSet, "pranzo")
                          ? html`
                              <div class="column is-4">
                                ${renderYesNoSelect("Pranzo", obj?.pranzo, (v) => {
                                  entry.turni[turno].pranzo = v;
                                  render(view(), root);
                                }, disabled)}
                              </div>
                            `
                          : null}

                        ${isExtraEnabled(extraEnabledSet, "cena")
                          ? html`
                              <div class="column is-4">
                                ${renderYesNoSelect("Cena", obj?.cena, (v) => {
                                  entry.turni[turno].cena = v;
                                  render(view(), root);
                                }, disabled)}
                              </div>
                            `
                          : null}

                        ${isExtraEnabled(extraEnabledSet, "intolleranze")
                          ? html`
                              <div class="column is-4">
                                <div class="field">
                                  <label class="label is-small">Intolleranze</label>
                                  <div class="control">
                                    <input
                                      class="input is-small"
                                      type="text"
                                      .value=${String(obj?.intolleranze ?? "")}
                                      ?disabled=${disabled}
                                      @input=${(e) => {
                                        entry.turni[turno].intolleranze = e?.target?.value ?? "";
                                        render(view(), root);
                                      }}
                                    />
                                  </div>
                                </div>
                              </div>
                            `
                          : null}

                        ${isExtraEnabled(extraEnabledSet, "cellulare")
                          ? html`
                              <div class="column is-6">
                                <div class="field">
                                  <label class="label is-small">Cellulare</label>
                                  <div class="control">
                                    <input
                                      class="input is-small"
                                      type="text"
                                      .value=${String(obj?.cellulare ?? "")}
                                      ?disabled=${disabled}
                                      @input=${(e) => {
                                        entry.turni[turno].cellulare = e?.target?.value ?? "";
                                        render(view(), root);
                                      }}
                                    />
                                  </div>
                                </div>
                              </div>
                            `
                          : null}

                        ${isExtraEnabled(extraEnabledSet, "email")
                          ? html`
                              <div class="column is-6">
                                <div class="field">
                                  <label class="label is-small">Email</label>
                                  <div class="control">
                                    <input
                                      class="input is-small"
                                      type="text"
                                      .value=${String(obj?.email ?? "")}
                                      ?disabled=${disabled}
                                      @input=${(e) => {
                                        entry.turni[turno].email = e?.target?.value ?? "";
                                        render(view(), root);
                                      }}
                                    />
                                  </div>
                                </div>
                              </div>
                            `
                          : null}

                        ${isExtraEnabled(extraEnabledSet, "luogo-di-nascita")
                          ? html`
                              <div class="column is-6">
                                <div class="field">
                                  <label class="label is-small">Luogo di nascita</label>
                                  <div class="control">
                                    <input
                                      class="input is-small"
                                      type="text"
                                      .value=${String(obj?.["luogo-di-nascita"] ?? "")}
                                      ?disabled=${disabled}
                                      @input=${(e) => {
                                        entry.turni[turno]["luogo-di-nascita"] = e?.target?.value ?? "";
                                        render(view(), root);
                                      }}
                                    />
                                  </div>
                                </div>
                              </div>
                            `
                          : null}

                        ${isExtraEnabled(extraEnabledSet, "note")
                          ? html`
                              <div class="column is-12">
                                <div class="field">
                                  <label class="label is-small">Note</label>
                                  <div class="control">
                                    <textarea
                                      class="textarea is-small"
                                      rows="2"
                                      .value=${String(obj?.note ?? "")}
                                      ?disabled=${disabled}
                                      @input=${(e) => {
                                        entry.turni[turno].note = e?.target?.value ?? "";
                                        render(view(), root);
                                      }}
                                    ></textarea>
                                  </div>
                                </div>
                              </div>
                            `
                          : null}
                      </div>
                    </div>
                  `
                : null}
            </div>
          `;
        })}
      </div>
    `;
  }

  // -------------------- TABLE RENDER --------------------
  function renderTable(tab, rowsRaw) {
    const rows = Array.isArray(rowsRaw) ? rowsRaw : [];
    const needle = getSearch(tab);
    const filtered = needle ? rows.filter((r) => matchesSearch(r, needle)) : rows;

    const onlyAcc = !!state.step2.onlyAcc[tab];
    const filtered2 = onlyAcc
      ? filtered.filter((r) => {
          if (tab === "volontari") return isPreAccredited("volontari", safeText(getCF(r)));
          if (tab === "mezzi") return isPreAccredited("mezzi", safeText(getTarga(r)));
          return isPreAccredited("materiali", safeText(getMaterialeId(r)));
        })
      : filtered;

    if (!rows.length) return html`<div class="notification is-light">Nessun elemento disponibile.</div>`;

    return html`
      ${filtered2.length === 0 ? html`<div class="notification is-warning is-light">Nessun risultato per i filtri correnti.</div>` : null}

      <div class="table-container">
        <table class="table is-striped is-hoverable is-fullwidth is-size-7">
          <thead>
            <tr>
              <th>Elemento</th>
              <th>Turni / Servizi</th>
            </tr>
          </thead>
          <tbody>
            ${filtered2.map((r) => {
              let key = null;
              let title = "—";
              let subtitle = null;

              if (tab === "volontari") {
                key = normalizeKeyByTab("volontari", safeText(getCF(r)));
                title = `${safeText(getCognome(r))} ${safeText(getNome(r))}`.trim();
                subtitle = html`
                  <div class="has-text-grey is-size-7">
                    ${safeText(getProvincia(r))} · ${safeText(getDataNascita(r))} · ${safeText(getLuogoNascita(r))}
                  </div>
                  <div class="has-text-grey is-size-7">
                    ${safeText(getCellulare(r))} · ${safeText(getEmail(r))}
                  </div>
                  <div class="has-text-grey is-size-7 mt-1"><code>${key}</code></div>
                `;
              } else if (tab === "mezzi") {
                key = normalizeKeyByTab("mezzi", safeText(getTarga(r)));
                title = `${safeText(getMarca(r))} ${safeText(getModello(r))}`.trim();
                subtitle = html`
                  <div class="has-text-grey is-size-7">
                    Provincia: ${safeText(getProvMezzo(r))} · Cat.: ${safeText(getCategoria(r))} · Tipo: ${safeText(getTipologia(r))}
                  </div>
                  <div class="has-text-grey is-size-7">Cod. inventario: ${safeText(getCodInv(r))}</div>
				  <div class="has-text-grey is-size-7">Org.: ${safeText(getOrganizzazione(r))}</div>
                  <div class="has-text-grey is-size-7 mt-1"><code>${key}</code></div>
                `;
              } else {
                key = normalizeKeyByTab("materiali", safeText(getMaterialeId(r)));
                title = getMaterialeLabel(r);
                subtitle = html`
                  <div class="has-text-grey is-size-7">ID materiale</div>
				  <div class="has-text-grey is-size-7">Org.: ${safeText(getOrganizzazione(r))}</div>
                  <div class="has-text-grey is-size-7"><code>${key}</code></div>
                `;
              }

              if (!key || key === "—") return null;

              attachBase(tab, key, r);

              const pre = isPreAccredited(tab, key);
              const rowClass = state.step2.highlightAcc && pre ? "has-background-success-light" : "";

              return html`
                <tr class=${rowClass}>
                  <td>
                    <div style="display:flex; gap:8px; align-items:center;">
                      <strong>${title}</strong>
                      ${pre ? html`<span class="tag is-success is-light is-small">preaccreditato</span>` : null}
                    </div>
                    ${subtitle}
                  </td>
                  <td>${renderTurnEditor(tab, key)}</td>
                </tr>
              `;
            })}
          </tbody>
        </table>
      </div>
    `;
  }

  // -------------------- ACTIONS --------------------
  async function saveAll() {
    saving = true;
    errorSave = null;
    state.step2.lastSync = null;
    render(view(), root);

    try {
      const v = validateDraft();
      if (!v.ok) throw new Error(v.msg);

      const resVol = await syncAccTable("volontari");
      const resMez = await syncAccTable("mezzi");
      const resMat = await syncAccTable("materiali");

      state.step2.lastSync = { volontari: resVol, mezzi: resMez, materiali: resMat };

      state.step2.acc.loaded = false;
      window.location.reload();
      return;
    } catch (e) {
      errorSave = e;
    } finally {
      saving = false;
      render(view(), root);
    }
  }

  // -------------------- VIEW --------------------
  function header() {
    const ev = getEventName();
    const turni = getTurniInfo().list;
    const servizi = getServiziInfo().list;

    return html`
      <div class="box p-3 mb-3">
        <div class="level" style="flex-wrap: wrap; gap: 12px; align-items: flex-start;">
          <div class="level-left" style="flex: 1 1 420px; min-width: 260px;">
            <div>
              <p class="title is-6 mb-1">Modifica preaccreditamento</p>
              <p class="subtitle is-7 mt-1">
                <strong>Organizzazione:</strong> ${safeText(orgName)}<br />
                <strong>Evento:</strong> ${safeText(ev)}
              </p>
              <p class="is-size-7 has-text-grey" style="overflow-wrap:anywhere;">
                <strong>Turni</strong>: ${turni.length ? turni.join(", ") : "—"}<br />
                <strong>Servizi</strong>: ${servizi.length ? servizi.map((s) => s.label).join(", ") : "—"}<br />
                <span class="has-text-grey">Nota: mezzi e materiali NON sono filtrati per organizzazione.</span>
              </p>
            </div>
          </div>

          <div class="level-right" style="flex: 0 0 auto; max-width: 100%;">
            <div style="display:flex; gap:8px; flex-wrap: wrap; justify-content:flex-end;">
              <button class="button is-secondary is-small" style="max-width:100%;" ?disabled=${loading || saving} @click=${() => window.location.reload()}>
                ← Indietro
              </button>
              <button class="button is-primary is-small" style="max-width:100%;" ?disabled=${loading || saving} @click=${saveAll}>
                ${saving ? "Salvataggio..." : "Salva"}
              </button>
            </div>
          </div>
        </div>

        ${errorSave
          ? html`
              <article class="message is-danger mt-3">
                <div class="message-header"><p>Errore salvataggio</p></div>
                <div class="message-body">${safeText(errorSave?.message || errorSave)}</div>
              </article>
            `
          : null}
      </div>
    `;
  }

  function viewBody() {
    const tab = state.step2.activeTab;
    const data = state.step2.data?.[tab];

    return html`
      <div class="tabs is-boxed is-small">
        <ul>
          <li class=${tab === "volontari" ? "is-active" : ""}>
            <a @click=${() => { state.step2.activeTab = "volontari"; render(view(), root); fetchIfNeeded("volontari"); }}>Volontari</a>
          </li>
          <li class=${tab === "mezzi" ? "is-active" : ""}>
            <a @click=${() => { state.step2.activeTab = "mezzi"; render(view(), root); fetchIfNeeded("mezzi"); }}>Mezzi</a>
          </li>
          <li class=${tab === "materiali" ? "is-active" : ""}>
            <a @click=${() => { state.step2.activeTab = "materiali"; render(view(), root); fetchIfNeeded("materiali"); }}>Materiali</a>
          </li>
        </ul>
      </div>

      ${error
        ? html`
            <article class="message is-danger">
              <div class="message-header"><p>Errore caricamento</p></div>
              <div class="message-body">${safeText(error?.message || error)}</div>
            </article>
          `
        : null}

      <div class="box">
        <div class="level" style="flex-wrap: wrap; gap: 12px;">
          <div class="level-left" style="flex: 1 1 420px; min-width: 260px;">
            <div>
              <p class="title is-6 mb-0">
                ${tab === "volontari"
                  ? "Volontari disponibili per accreditamento"
                  : tab === "mezzi"
                    ? "Mezzi disponibili per accreditamento"
                    : "Materiali disponibili per accreditamento"}
              </p>
              <p class="subtitle is-7 mt-1 has-text-grey">
                Seleziona i turni e scegli il servizio per ogni turno selezionato.
              </p>
            </div>
          </div>
          <div class="level-right" style="flex: 1 1 340px; max-width: 100%;">
            ${renderSearchBox(tab)}
            ${renderQuickFilters(tab)}
          </div>
        </div>

        ${loading ? html`<div class="notification is-info is-light">Caricamento...</div>` : null}
        ${!loading ? renderTable(tab, data || []) : null}
      </div>
    `;
  }

  function view() {
    return html`
        <div class="container">
          ${header()}
          ${viewBody()}
        </div>
    `;
  }

  // -------------------- BOOT --------------------
  if (!state.step2._booted) {
    state.step2._booted = true;
    fetchIfNeeded(state.step2.activeTab);
  } else {
    if (!Array.isArray(state.step2.data[state.step2.activeTab]) && !loading) {
      fetchIfNeeded(state.step2.activeTab);
    }
  }

  return view();
}
