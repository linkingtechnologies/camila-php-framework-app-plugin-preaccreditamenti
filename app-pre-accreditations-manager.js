// app-pre-accreditations-manager.js
import { html, render } from "../../../../../camila/js/lit-html/lit-html.js";

const VERSION = window.APP_CONFIG?.version || Date.now();
const root = document.getElementById("app");

function showError(title, err) {
  const message =
    err?.message || (typeof err === "string" ? err : "") || "Errore sconosciuto";

  render(
    html`
        <div class="container">
          <article class="message is-danger">
            <div class="message-header">
              <p>${title}</p>
            </div>
            <div class="message-body">
              <p class="mb-3">${message}</p>
              <pre style="white-space: pre-wrap;">${String(err?.stack || "")}</pre>
            </div>
          </article>
        </div>
    `,
    root
  );
}

if (typeof WorkTableClient !== "function") {
  showError(
    "Errore inizializzazione",
    new Error("WorkTableClient non disponibile")
  );
  throw new Error("WorkTableClient non disponibile");
}

const client = WorkTableClient(window.APP_CONFIG || {});

function getQueryParam(name) {
  try {
    const url = new URL(window.location.href);
    return url.searchParams.get(name);
  } catch {
    return null;
  }
}

// ✅ blocca back del browser (e forza refresh se provato)
function lockBrowserBack() {
  try {
    history.replaceState({ __wizard: true }, document.title, window.location.href);
    history.pushState({ __wizard_lock: true }, document.title, window.location.href);

    window.addEventListener("popstate", () => {
      // rimettiamo subito lo state in cima
      history.pushState({ __wizard_lock: true }, document.title, window.location.href);
      // refresh totale per evitare stati inconsistenti / step2 “fantasma”
      window.location.reload();
    });
  } catch {
    // no-op
  }
}

lockBrowserBack();

const state = {
  step: 1,
  eventId: getQueryParam("custom"),

  event: null,

  activeTab: "volontari",
  volontariEvento: null,
  mezziEvento: null,
  materialiEvento: null,

  selectedFilterByTab: {
    volontari: "all",
    mezzi: "all",
    materiali: "all",
  },

  selectedOrgByTab: {
    volontari: "all",
    mezzi: "all",
    materiali: "all",
  },

  editOrg: null,
  editOrgCode: null,

  accreditationDraft: {},
  step1: {},
  step2: {},
};

function goTo(step) {
  state.step = step;
  // aggiorna history "in avanti" solo, così anche le gesture non tornano indietro
  try {
    history.pushState({ __wizard_step: step }, document.title, window.location.href);
  } catch {
    // no-op
  }
  mount();
}

async function loadStep(n) {
  return import(`./views/pre-accreditations-manager/step${n}.js?v=${VERSION}`);
}

function ensureEditOrgFromState() {
  if (state.editOrg && state.editOrg !== "all") return;

  const cand = state.selectedOrgByTab?.volontari;
  if (cand && cand !== "all") state.editOrg = cand;
}

async function mount() {
  try {
    if (state.step === 1) {
      const { Step1 } = await loadStep(1);
      render(await Step1({ state, client, goTo, html, render, root }), root);
      return;
    }

    if (state.step === 2) {
      ensureEditOrgFromState();
      const { Step2 } = await loadStep(2);
      render(await Step2({ state, client, goTo, html, render, root }), root);
      return;
    }

    state.step = 1;
    const { Step1 } = await loadStep(1);
    render(await Step1({ state, client, goTo, html, render, root }), root);
  } catch (e) {
    showError("Errore render wizard", e);
  }
}

render(html`<div class="notification is-warning">App avviata ✅</div>`, root);
mount();
