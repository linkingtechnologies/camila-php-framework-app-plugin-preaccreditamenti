// app-pre-accreditations-manager.js — Preaccreditamento (wizard, 2 steps)
//
// Entry point only, plus what is specific to this wizard: the event id from the
// URL, the initial state and the browser Back lock. The shared bootstrap lives in
// app-boot.js and is imported dynamically with the version in the query string:
// mountMiniApp() emits this file's <script> tag without one, so the browser caches
// it forever and a static import would freeze app-boot.js with it.
const VERSION = window.APP_CONFIG?.version || Date.now();

// Back would leave a half-filled step behind: reload the page instead, which
// starts again from step 1.
function lockBrowserBack() {
  history.replaceState({ __wizard: true }, document.title, window.location.href);
  history.pushState({ __wizard_lock: true }, document.title, window.location.href);

  window.addEventListener("popstate", () => {
    history.pushState({ __wizard_lock: true }, document.title, window.location.href);
    window.location.reload();
  });
}

lockBrowserBack();

import(`./app-boot.js?v=${VERSION}`).then(({ mountSpa }) =>
  mountSpa({
    view: "pre-accreditations-manager",
    steps: 2,
    loading: "spinner",
    state: {
      eventId: new URL(window.location.href).searchParams.get("custom"),
      event: null,

      activeTab: "volontari",
      volontariEvento: null,
      mezziEvento: null,
      materialiEvento: null,

      selectedFilterByTab: { volontari: "all", mezzi: "all", materiali: "all" },
      selectedOrgByTab: { volontari: "all", mezzi: "all", materiali: "all" },

      editOrg: null,
      editOrgCode: null,

      accreditationDraft: {},
      step1: {},
      step2: {},
    },
  })
);
