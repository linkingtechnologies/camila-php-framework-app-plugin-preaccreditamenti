// ./views/resource-manager/step1.js
export async function Step1(props) {
  const { state, client, goTo, html, render, root } = props;

  // -------------------- STATE INIT --------------------
  console.log("[RM] Step1() LOADED", new Date().toISOString());

  state.step1 ||= {};

  // Catalog organizzazioni (codice -> nome) comune a tutti i tab
  state.step1.orgCatalog ||= null; // [{ code, name }]
  state.step1.orgCatalogLoaded ||= false;
  state.step1.orgCatalogError ||= null;

  // Catalog province (unique) comune a tutti i tab (derivato dalla stessa distinct)
  state.step1.provinceCatalog ||= null; // ["RM","MI",...]
  state.step1.provinceCatalogLoaded ||= false;
  state.step1.provinceCatalogError ||= null;

  state.step1.activeTab ||= state.activeTab || "volontari";
  state.activeTab = state.step1.activeTab;

  state.step1.sortByTab ||= {
    volontari: { key: "cognome", dir: "asc" },
    mezzi: { key: "targa", dir: "asc" },
    materiali: { key: "id-materiale", dir: "asc" },
  };

  state.selectedOrgByTab ||= {
    volontari: "all",
    mezzi: "all",
    materiali: "all",
  };

  // Paginazione server-side (per tab)
  state.step1.paginationByTab ||= {
    volontari: { page: 1, size: 50, total: 0, totalPages: 1, hasNext: false },
    mezzi: { page: 1, size: 50, total: 0, totalPages: 1, hasNext: false },
    materiali: { page: 1, size: 50, total: 0, totalPages: 1, hasNext: false },
  };

  // Filtro per colonna server-side (cs)
  state.step1.columnFilterByTab ||= {
    volontari: { col: "cognome", op: "cs", val: "" },
    mezzi: { col: "targa", op: "cs", val: "" },
    materiali: { col: "id-materiale", op: "cs", val: "" },
  };

  // Cache page corrente (records)
  state.master ||= { volontari: null, mezzi: null, materiali: null };

  // Permissions cache + global fallback
  state.step1.permissionsByTab ||= {
    volontari: null,
    mezzi: null,
    materiali: null,
  };
  if (state.step1.readOnlyGlobal === undefined) state.step1.readOnlyGlobal = false;

  // -------------------- CONFIG --------------------
  const TAB_LABELS = {
    volontari: "Volontari",
    mezzi: "Mezzi",
    materiali: "Materiali",
  };

  const TAB_TABLE = {
    volontari: "db-volontari",
    mezzi: "db-mezzi",
    materiali: "db-materiali",
  };

  // colonne filtro selezionabili (esplicite)
  const FILTERABLE_COLS = {
    volontari: ["codice-fiscale", "cognome", "nome", "organizzazione"],
    mezzi: ["targa", "marca", "modello", "categoria", "tipologia", "organizzazione"],
    materiali: ["id-materiale", "categoria", "tipologia", "marca", "modello", "organizzazione"],
  };

  const PREFERRED_COLS = {
    volontari: [
      "codice-fiscale",
      "cognome",
      "nome",
      "data-di-nascita",
      "luogo-di-nascita",
      "cellulare",
      "organizzazione",
      "codice-organizzazione",
      "provincia",
    ],
    mezzi: [
      "targa",
      "codice-inventario",
      "codice-inventario-regionale",
      "categoria",
      "tipologia",
      "note",
      "marca",
      "modello",
      "note-ulteriori",
      "organizzazione",
      "codice-organizzazione",
      "provincia",
      "proprietario",
    ],
    materiali: [
      "id-materiale",
	  "codice-inventario",
	  "codice-inventario-regionale",
      "categoria",
      "tipologia",
	  "note",
      "marca",
      "modello",
	  "note-ulteriori",
      "organizzazione",
      "codice-organizzazione",
	  "provincia",
      "proprietario"
    ],
  };

  const COL_LABELS = {
    "codice-fiscale": "Codice fiscale",
    cognome: "Cognome",
    nome: "Nome",
    cellulare: "Cellulare",
    provincia: "Provincia",
    organizzazione: "Organizzazione",
    "data-di-nascita": "Data di nascita",
    "luogo-di-nascita": "Luogo di nascita",
    "codice-organizzazione": "Cod. Org.",
    "codice-inventario": "Cod. inv.",
    targa: "Targa",
    categoria: "Categoria",
    tipologia: "Tipologia",
    marca: "Marca",
    modello: "Modello",
    "id-materiale": "Id mat.",
    "nome-referente": "Nome ref.",
    "numero-telefono-referente": "Num. tel. ref.",
    proprietario: "Proprietario",
    "codice-inventario-regionale": "Cod. inv. reg.",
    provenienza: "Provenienza",
    note: "Note",
    "note-ulteriori": "Note ulteriori",
  };

  // -------------------- HELPERS --------------------
  const safe = (v) => (v ?? "").toString();

  function normalizeListResponse(res) {
    const candidates = [
      res?.records, // ✅ formato backend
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

  function normalizeDistinctResponse(res) {
    if (Array.isArray(res)) return res;
    if (Array.isArray(res?.records)) return res.records;
    if (Array.isArray(res?.data?.records)) return res.data.records;
    return [];
  }

  async function ensureOrgCatalog() {
    // unico fetch che popola sia orgCatalog che provinceCatalog
    if (state.step1.orgCatalogLoaded && state.step1.provinceCatalogLoaded) return;

    try {
      const res = await client.table("db-volontari").distinct("codice-organizzazione", {
        include: "codice-organizzazione,organizzazione,provincia",
      });

      const rows = normalizeDistinctResponse(res);

      // dedup difensivo + sorting deterministico
      const orgMap = new Map(); // code -> name
      const provSet = new Set(); // province unique

      for (const r of rows) {
        const code = (r?.["codice-organizzazione"] ?? "").toString().trim();
        const name = (r?.["organizzazione"] ?? "").toString().trim();
        const prov = (r?.["provincia"] ?? "").toString().trim().toUpperCase();

        if (code && !orgMap.has(code)) orgMap.set(code, name);
        if (prov) provSet.add(prov);
      }

      const orgList = [...orgMap.entries()]
        .map(([code, name]) => ({ code, name }))
        .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: "base" }));

      const provList = [...provSet].sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" })
      );

      state.step1.orgCatalog = orgList;
      state.step1.orgCatalogLoaded = true;
      state.step1.orgCatalogError = null;

      state.step1.provinceCatalog = provList;
      state.step1.provinceCatalogLoaded = true;
      state.step1.provinceCatalogError = null;
    } catch (e) {
      state.step1.orgCatalog = [];
      state.step1.orgCatalogLoaded = true;
      state.step1.orgCatalogError = e?.message || String(e);

      state.step1.provinceCatalog = [];
      state.step1.provinceCatalogLoaded = true;
      state.step1.provinceCatalogError = e?.message || String(e);
    }
  }

  function resetPage(tab) {
    const pag = state.step1.paginationByTab[tab];
    pag.page = 1;
    pag.hasNext = false;
    pag.total = 0;
    pag.totalPages = 1;
  }

  function getOrder(tab) {
    const spec = state.step1.sortByTab?.[tab];
    if (!spec?.key) return null;
    return [[spec.key, spec.dir || "asc"]];
  }

  function buildFilters(tab) {
    const out = [];

    // org filter server-side (eq)
    const orgSel = state.selectedOrgByTab?.[tab] || "all";
    if (orgSel && orgSel !== "all") {
      out.push(client.filter("codice-organizzazione", "eq", orgSel));
    }

    // column filter server-side (cs)
    const f = state.step1.columnFilterByTab?.[tab];
    const col = f?.col;
    const op = f?.op || "cs";
    const val = (f?.val || "").trim();

    if (col && val) {
      out.push(client.filter(col, op, val));
    }

    return out;
  }

  function normalizePermissionsPayload(payload) {
    const can = payload?.can;
    if (can && typeof can === "object") {
      return {
        canCreate: !!can.create,
        canUpdate: !!can.update,
        canDelete: !!can.delete,
        canRead: can.read !== undefined ? !!can.read : true,
        _raw: payload,
      };
    }

    const p = payload || {};
    const pickBool = (...keys) => {
      for (const k of keys) {
        const v = p?.[k];
        if (typeof v === "boolean") return v;
      }
      return undefined;
    };

    const canCreate =
      pickBool("create", "canCreate", "insert", "canInsert", "write", "canWrite") ?? false;
    const canUpdate =
      pickBool("update", "canUpdate", "edit", "canEdit", "write", "canWrite") ?? false;
    const canDelete =
      pickBool("delete", "canDelete", "remove", "canRemove", "write", "canWrite") ?? false;
    const canRead = pickBool("read", "canRead") ?? true;

    return { canCreate, canUpdate, canDelete, canRead, _raw: payload };
  }

  function getEffectivePermissions(tab) {
    if (state.step1.readOnlyGlobal) {
      return { canCreate: false, canUpdate: false, canDelete: false, canRead: true, readOnly: true };
    }
    const p = state.step1.permissionsByTab?.[tab];
    if (!p) {
      return { canCreate: false, canUpdate: false, canDelete: false, canRead: true, readOnly: true };
    }
    return { ...p, readOnly: false };
  }

  // -------------------- RENDER LOOP (deterministico) --------------------
  let renderSeq = 0;

  async function refresh() {
    const seq = ++renderSeq;
    const tpl = await view();
    if (seq !== renderSeq) return;
    render(tpl, root);
  }

  // -------------------- PERMISSIONS LOAD --------------------
  async function ensurePermissions(tab) {
    if (state.step1.readOnlyGlobal) return;

    if (state.step1.permissionsByTab?.[tab]) return;

    const tableName = TAB_TABLE[tab];

    try {
      const table = client.table(tableName);

      if (typeof table.permissions === "function") {
        const res = await table.permissions();
        state.step1.permissionsByTab[tab] = normalizePermissionsPayload(res);
        return;
      }

      if (typeof client.permissions === "function") {
        const res = await client.permissions(tableName);
        state.step1.permissionsByTab[tab] = normalizePermissionsPayload(res);
        return;
      }

      state.step1.readOnlyGlobal = true;
    } catch (err) {
      state.step1.readOnlyGlobal = true;
    }
  }

  // -------------------- LOAD PAGE (server-side) --------------------
  async function ensureLoaded(tab) {
    const pag = state.step1.paginationByTab[tab];
    const size = Number(pag.size) || 50;
    let page = Number(pag.page) || 1;

    const table = client.table(TAB_TABLE[tab]);

    const res = await table.list({
      filters: buildFilters(tab),
      order: getOrder(tab),
      page: [page, size],
    });

    const rows = normalizeListResponse(res);

    const total = Number(res?.results ?? rows.length ?? 0);
    const totalPages = Math.max(1, Math.ceil(total / size));

    page = Math.min(page, totalPages);
    pag.page = page;

    pag.total = total;
    pag.totalPages = totalPages;
    pag.hasNext = page < totalPages;

    state.master[tab] = rows;
  }

  // -------------------- SORT HANDLERS --------------------
  function setSort(tab, key) {
    const cur = state.step1.sortByTab?.[tab] || { key: null, dir: "asc" };
    const nextDir = cur.key === key ? (cur.dir === "asc" ? "desc" : "asc") : "asc";
    state.step1.sortByTab[tab] = { key, dir: nextDir };
    resetPage(tab);
    refresh();
  }

  // -------------------- UI HANDLERS --------------------
  function setTab(tab, e) {
    if (e?.preventDefault) e.preventDefault();
    state.step1.activeTab = tab;
    state.activeTab = tab;
    refresh();
  }

  function onOrgChange(tab, v) {
    state.selectedOrgByTab[tab] = v || "all";
    resetPage(tab);
    refresh();
  }

  function onFilterColChange(tab, col) {
    state.step1.columnFilterByTab[tab].col = col;
    resetPage(tab);
    refresh();
  }

  function onFilterValChange(tab, val) {
    state.step1.columnFilterByTab[tab].val = val || "";
    resetPage(tab);
    refresh();
  }

  function onPageSizeChange(tab, size) {
    const pag = state.step1.paginationByTab[tab];
    pag.size = Number(size) || 50;
    resetPage(tab);
    refresh();
  }

  function prevPage(tab) {
    const pag = state.step1.paginationByTab[tab];
    pag.page = Math.max(1, (Number(pag.page) || 1) - 1);
    refresh();
  }

  function nextPage(tab) {
    const pag = state.step1.paginationByTab[tab];
    if (!pag.hasNext) return;
    pag.page = (Number(pag.page) || 1) + 1;
    refresh();
  }

  function startCreate(tab) {
    const perms = getEffectivePermissions(tab);
    if (!perms.canCreate) return;
    state.editTab = tab;
    state.editId = null;
    state.editMode = "create";
    goTo(2);
  }

  function startEdit(tab, id) {
    const perms = getEffectivePermissions(tab);
    if (!perms.canUpdate) return;
    state.editTab = tab;
    state.editId = id;
    state.editMode = "edit";
    goTo(2);
  }

  async function doDelete(tab, row) {
    const perms = getEffectivePermissions(tab);
    if (!perms.canDelete) return;

    const id = row?.id;
    if (!id) return;

    const labelKey = tab === "volontari" ? "codice-fiscale" : tab === "mezzi" ? "targa" : "id-materiale";
    const label = safe(row?.[labelKey] || row?.id);

    const ok = window.confirm(`Eliminare definitivamente "${label}"?`);
    if (!ok) return;

    try {
      await client.table(TAB_TABLE[tab]).remove(id);

      const pag = state.step1.paginationByTab[tab];
      if ((state.master?.[tab]?.length || 0) <= 1 && (pag.page || 1) > 1) {
        pag.page = Math.max(1, pag.page - 1);
      }

      await refresh();
    } catch (e) {
      alert(`Errore eliminazione: ${e?.message || e}`);
    }
  }

  function PaginationControls(tab, pag) {
    return html`
      <div class="buttons are-small has-addons">
        <button class="button is-small" ?disabled=${(pag.page || 1) <= 1} @click=${() => prevPage(tab)}>
          <span class="icon is-small"><i class="ri-arrow-left-s-line"></i></span>
        </button>

        <button class="button is-small is-static">
          ${String(pag.page || 1)} / ${String(pag.totalPages || 1)}
        </button>

        <button class="button is-small" ?disabled=${!pag.hasNext} @click=${() => nextPage(tab)}>
          <span class="icon is-small"><i class="ri-arrow-right-s-line"></i></span>
        </button>
      </div>
    `;
  }

  // -------------------- VIEW --------------------
  async function view() {
    const tab = state.step1.activeTab;

    await ensureOrgCatalog();
    await ensurePermissions(tab);
    await ensureLoaded(tab);

    const rows = state.master?.[tab] || [];
    const pag = state.step1.paginationByTab[tab];
    const f = state.step1.columnFilterByTab[tab];

    const perms = getEffectivePermissions(tab);
    const showActionsCol = perms.canUpdate || perms.canDelete;

    // NEW: range “Mostrati X–Y di T” (deterministico, basato su page/size e rows.length)
    const page = Number(pag.page) || 1;
    const size = Number(pag.size) || 50;
    const total = Number(pag.total) || 0;
    const from = total === 0 ? 0 : (page - 1) * size + 1;
    const to = total === 0 ? 0 : (from + Math.max(0, rows.length) - 1);

    const cols = (() => {
      const set = new Set();
      for (const r of rows) Object.keys(r || {}).forEach((k) => set.add(k));
      set.delete("id");
      set.delete("uuid");

      const preferred = PREFERRED_COLS[tab] || [];
      const extra = [...set].filter((k) => !preferred.includes(k));
      extra.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));

      return [...preferred.filter((k) => set.has(k)), ...extra];
    })();

    return html`
      <div class="container">
        <section class="section">
          <div class="level is-mobile">
            <div class="level-left">
              <div class="level-item">
                <h1 class="title is-5">Database Risorse</h1>
              </div>
            </div>
            <div class="level-right">
              <div class="level-item">
                ${perms.canCreate
                  ? html`
                      <button class="button is-small is-primary" @click=${() => startCreate(tab)}>
                        <span class="icon is-small"><i class="ri-add-line"></i></span>
                        <span>Aggiungi nuova risorsa nella categoria ${TAB_LABELS[tab]}</span>
                      </button>
                    `
                  : html`
                      <button class="button is-small" disabled title="Sola lettura">
                        <span class="icon is-small"><i class="ri-lock-line"></i></span>
                        <span>Sola lettura</span>
                      </button>
                    `}
              </div>
            </div>
          </div>

          <div class="tabs is-boxed is-small">
            <ul>
              ${Object.keys(TAB_LABELS).map(
                (k) => html`
                  <li class=${k === tab ? "is-active" : ""}>
                    <a href="#" @click=${(e) => setTab(k, e)}>${TAB_LABELS[k]}</a>
                  </li>
                `
              )}
            </ul>
          </div>

          <div class="box p-3">
            <div class="is-flex is-flex-wrap-wrap" style="gap: .75rem;">
              <div style="flex: 0 1 16rem; min-width: 14rem;">
                <label class="label is-small mb-1">Organizzazione</label>
                <div class="control">
                  <div class="select is-small is-fullwidth">
                    <select
                      .value=${state.selectedOrgByTab?.[tab] || "all"}
                      @change=${(e) => onOrgChange(tab, e.target.value)}
                    >
                      ${[
                        html`<option value="all">Tutte</option>`,
                        ...(state.step1.orgCatalog || []).map((o) => html`<option value=${o.code}>${o.name}</option>`),
                      ]}
                    </select>
                  </div>
                </div>
              </div>

              <div style="flex: 1 1 22rem; min-width: 0;">
                <label class="label is-small mb-1">Filtro per colonna</label>
                <div class="field has-addons">
                  <p class="control">
                    <span class="select is-small">
                      <select .value=${f.col} @change=${(e) => onFilterColChange(tab, e.target.value)}>
                        ${(FILTERABLE_COLS[tab] || []).map((c) => html`<option value=${c}>${COL_LABELS[c] || c}</option>`)}
                      </select>
                    </span>
                  </p>
                  <p class="control is-expanded">
                    <input
                      class="input is-small"
                      type="text"
                      placeholder="contiene…"
                      .value=${f.val || ""}
                      @input=${(e) => onFilterValChange(tab, e.target.value)}
                    />
                  </p>
                </div>
                <p class="help is-size-7">
                  ${state.step1.readOnlyGlobal ? html` <span><i class="ri-lock-line"></i> sola lettura</span>` : null}
                </p>
              </div>

              <div style="flex: 0 1 10rem; min-width: 10rem;">
                <label class="label is-small mb-1">Per pagina</label>
                <div class="control">
                  <div class="select is-small is-fullwidth">
                    <select .value=${String(pag.size)} @change=${(e) => onPageSizeChange(tab, e.target.value)}>
                      <option value="20">20</option>
                      <option value="25">25</option>
                      <option value="50">50</option>
                      <option value="100">100</option>
                      <option value="200">200</option>
                    </select>
                  </div>
                </div>
              </div>

            </div>
          </div>

          <!-- NEW: barra risultati vicino alla tabella (totale + range) -->
          <div class="is-flex is-justify-content-space-between is-align-items-center mb-2" style="gap:.75rem;">
            <div class="is-size-7 has-text-grey">
              ${total === 0
                ? html`Nessun risultato.`
                : html`Mostrati <strong>${from}</strong>–<strong>${to}</strong> di <strong>${total}</strong>`}
            </div>
            <div class="is-flex is-align-items-center" style="gap:.5rem;">
              ${PaginationControls(tab, pag)}
            </div>
          </div>

          <div class="table-container">
            <table class="table is-small is-narrow is-fullwidth is-hoverable is-striped">
              <thead>
                <tr>
                  ${showActionsCol ? html`<th style="width:70px;"></th>` : null}
                  ${cols.map((c) => {
                    const spec = state.step1.sortByTab?.[tab];
                    const active = spec?.key === c;
                    const icon = active
                      ? spec.dir === "asc"
                        ? "ri-arrow-up-s-line"
                        : "ri-arrow-down-s-line"
                      : "ri-arrow-up-down-line";

                    return html`
                      <th style="cursor:pointer; user-select:none;" @click=${() => setSort(tab, c)} title="Ordina">
                        <span class="is-flex is-align-items-center" style="gap:.25rem;">
                          <span>${COL_LABELS[c] || c}</span>
                          <i class="${icon}"></i>
                        </span>
                      </th>
                    `;
                  })}
                </tr>
              </thead>

              <tbody>
                ${rows.length === 0
                  ? html`
                      <tr>
                        <td colspan=${cols.length + (showActionsCol ? 1 : 0)}>
                          <div class="notification is-light p-2">Nessun risultato.</div>
                        </td>
                      </tr>
                    `
                  : rows.map(
                      (r) => html`
                        <tr
                          @dblclick=${() => { if (perms.canUpdate) startEdit(tab, r.id); }}
                          style=${perms.canUpdate ? "cursor:pointer" : ""}
                        >
                          ${showActionsCol
                            ? html`
                                <td class="has-text-centered" style="vertical-align:middle;">
                                  <div class="buttons are-small is-justify-content-center is-flex is-flex-wrap-nowrap">
                                    <button
                                      class="button is-small is-info is-light"
                                      @click=${() => startEdit(tab, r.id)}
                                      ?disabled=${!perms.canUpdate}
                                      title=${perms.canUpdate ? "Modifica" : "Sola lettura"}
                                    >
                                      <span class="icon is-small"><i class="ri-pencil-line"></i></span>
                                    </button>

                                    <button
                                      class="button is-small is-danger is-light"
                                      @click=${() => doDelete(tab, r)}
                                      ?disabled=${!perms.canDelete}
                                      title=${perms.canDelete ? "Elimina" : "Sola lettura"}
                                    >
                                      <span class="icon is-small"><i class="ri-delete-bin-6-line"></i></span>
                                    </button>
                                  </div>
                                </td>
                              `
                            : null}

                          ${cols.map(
                            (c) => html`
                              <td
                                style="max-width: 28rem; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;"
                                title=${safe(r?.[c] ?? "")}
                              >
                                ${safe(r?.[c] ?? "")}
                              </td>
                            `
                          )}
                        </tr>
                      `
                    )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    `;
  }

  return view();
}
