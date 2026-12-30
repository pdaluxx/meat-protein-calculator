/* ========================================================================
   Meat Protein Calculator — UI layer (DOM)
   Talks to js/calc.js (pure logic) and js/storage.js (custom meats).
   ======================================================================== */

import {
  calculate,
  convertToGrams,
  validateWeight,
  totalResults,
  roundTotals,
  UNITS,
  STATES
} from "./calc.js";

import {
  loadCustomMeats,
  saveCustomMeats,
  addCustomMeat,
  removeCustomMeat,
  loadList,
  saveList,
  customToEntry,
  makeCustomId
} from "./storage.js";

// DOM refs
const $ = (id) => document.getElementById(id);
const meatSearch = $("meat-search");
const meatSelect = $("meat-list");
const cutSelect = $("cut-list");
const stateRadios = document.querySelectorAll('input[name="state"]');
const weightInput = $("weight");
const weightUnit = $("weight-unit");
const weightError = $("weight-error");
const resProtein = $("res-protein");
const resKcal = $("res-kcal");
const resFat = $("res-fat");
const resBasis = $("res-basis");
const btnAdd = $("btn-add");
const listEmpty = $("list-empty");
const listEl = $("meat-list-items");
const btnClear = $("btn-clear");
const totProtein = $("tot-protein");
const totKcal = $("tot-kcal");
const totFat = $("tot-fat");

// Custom meat form
const cName = $("c-name");
const cCut = $("c-cut");
const cProtein = $("c-protein");
const cKcal = $("c-kcal");
const cFat = $("c-fat");
const btnSaveCustom = $("btn-save-custom");
const customMsg = $("custom-msg");
const customMeatsList = $("custom-meats-list");
const customMeatsEmpty = $("custom-meats-empty");

// Install hint (PWA)
const installHint = $("install-hint");
const btnInstall = $("btn-install");
const btnInstallDismiss = $("btn-install-dismiss");

// Grouping for the meat picker (display order + icons)
const GROUP_ORDER = ["Poultry", "Beef", "Pork", "Fish & Seafood", "Egg", "Custom"];
const GROUP_EMOJI = {
  Poultry: "🍗",
  Beef: "🥩",
  Pork: "🐷",
  "Fish & Seafood": "🐟",
  Egg: "🥚",
  Custom: "✨"
};
function groupSlug(group) {
  return String(group).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
function groupOf(meatId) {
  const entry = meats.find((m) => m.id === meatId);
  return entry ? entry.group : "Custom";
}

// Tracks ids of items just added, so renderList can flag them for a pop-in animation
const justAdded = new Set();

// State
let meats = [];            // full list (built-in + custom)
let currentMeatId = null;
let currentCut = null;
let currentState = "raw";  // raw | cooked
let items = [];            // added items: { id, name, cut, state, weight, unit, protein, kcal, fat, grams }

/* ------------------------------------------------------------------ */
/*  Load data                                                         */
/* ------------------------------------------------------------------ */

async function loadData() {
  // 1) Built-in meats
  let builtIn = [];
  try {
    const res = await fetch("meats.json");
    if (!res.ok) throw new Error("meats.json not found");
    const data = await res.json();
    builtIn = data.meats || [];
  } catch (e) {
    console.error("Failed to load meats.json:", e);
    builtIn = [];
  }

  // 2) Custom meats from localStorage
  const custom = loadCustomMeats();

  meats = [...builtIn, ...custom.map(customToEntry)];

  // 3) Saved combined list
  items = loadList();

  renderMeatSelect();
  renderCuts();
  renderCustomMeats();
  renderList();
  updateResult();
}

/* ------------------------------------------------------------------ */
/*  Renderers                                                         */
/* ------------------------------------------------------------------ */

function renderMeatSelect() {
  meatSelect.innerHTML = "";
  // Dedupe (meat, cut) pairs and bucket by group so the picker is scannable.
  const seen = new Set();
  const byGroup = {};
  meats.forEach((m) => {
    const key = `${m.name}|${m.cut}`;
    if (seen.has(key)) return;
    seen.add(key);
    (byGroup[m.group] || (byGroup[m.group] = [])).push(m);
  });
  GROUP_ORDER.forEach((group) => {
    const groupMeats = byGroup[group];
    if (!groupMeats || groupMeats.length === 0) return;
    const og = document.createElement("optgroup");
    og.label = `${GROUP_EMOJI[group] || ""} ${group}`;
    groupMeats.forEach((m) => {
      const o = document.createElement("option");
      o.value = m.id;
      o.textContent = `${m.name} — ${m.cut}`;
      o.dataset.group = m.group;
      og.appendChild(o);
    });
    meatSelect.appendChild(og);
  });
  // Any groups not in GROUP_ORDER still get rendered.
  Object.keys(byGroup).forEach((group) => {
    if (GROUP_ORDER.includes(group)) return;
    const og = document.createElement("optgroup");
    og.label = `${GROUP_EMOJI[group] || ""} ${group}`;
    byGroup[group].forEach((m) => {
      const o = document.createElement("option");
      o.value = m.id;
      o.textContent = `${m.name} — ${m.cut}`;
      o.dataset.group = m.group;
      og.appendChild(o);
    });
    meatSelect.appendChild(og);
  });
  // Keep selection valid
  if (meats.length > 0) {
    currentMeatId = meats[0].id;
    currentCut = meats[0].cut;
  }
}

function renderCuts() {
  cutSelect.innerHTML = "";
  const entry = meats.find((m) => m.id === currentMeatId);
  if (!entry) return;
  const o = document.createElement("option");
  o.value = entry.cut;
  o.textContent = entry.cut;
  cutSelect.appendChild(o);
  currentCut = entry.cut;
}

function formatBasis(entry, state, weight, unit, grams) {
  const source = entry.source || "Custom entry";
  const gramsDisplay = grams.toFixed(0);
  return `Per ${gramsDisplay} g (${weight} ${unit}), ${state}. Source: ${source}.`;
}

function updateResult() {
  // Reset
  resProtein.textContent = "–";
  resKcal.textContent = "–";
  resFat.textContent = "–";
  resBasis.textContent = "";

  const entry = meats.find((m) => m.id === currentMeatId);
  if (!entry || entry.cut !== currentCut) return;

  const weight = weightInput.value.trim();
  const unit = weightUnit.value;

  const weightCheck = validateWeight(weight);
  if (!weightCheck.ok) {
    weightError.textContent = weightCheck.error;
    return;
  }
  weightError.textContent = "";

  const calc = calculate(meats, currentMeatId, currentCut, currentState, weightCheck.grams, unit);
  if (!calc.ok) {
    weightError.textContent = calc.error;
    return;
  }

  resProtein.textContent = calc.protein.toFixed(1);
  resKcal.textContent = Math.round(calc.kcal).toLocaleString();
  resFat.textContent = calc.fat.toFixed(1);

  const grams = convertToGrams(weightCheck.grams, unit);
  resBasis.textContent = formatBasis(entry, currentState, weightCheck.grams, unit, grams);
}

/* ------------------------------------------------------------------ */
/*  Events                                                            */
/* ------------------------------------------------------------------ */

meatSearch.addEventListener("input", () => {
  const term = meatSearch.value.toLowerCase();
  const options = meatSelect.options;
  for (let i = 0; i < options.length; i++) {
    const o = options[i];
    const show = o.textContent.toLowerCase().includes(term);
    o.style.display = show ? "" : "none";
  }
  // Hide groups with no visible options left.
  meatSelect.querySelectorAll("optgroup").forEach((og) => {
    const hasVisible = Array.from(og.options).some((o) => o.style.display !== "none");
    og.style.display = hasVisible ? "" : "none";
  });
});

meatSelect.addEventListener("change", (e) => {
  currentMeatId = e.target.value;
  renderCuts();
  updateResult();
});

cutSelect.addEventListener("change", (e) => {
  currentCut = e.target.value;
  updateResult();
});

stateRadios.forEach((r) => {
  r.addEventListener("change", () => {
    currentState = r.value;
    updateResult();
  });
});

weightInput.addEventListener("input", updateResult);
weightUnit.addEventListener("change", updateResult);

btnAdd.addEventListener("click", () => {
  const entry = meats.find((m) => m.id === currentMeatId);
  if (!entry || entry.cut !== currentCut) return;

  const weight = weightInput.value.trim();
  const weightCheck = validateWeight(weight);
  if (!weightCheck.ok) {
    weightError.textContent = weightCheck.error;
    weightInput.focus();
    return;
  }

  const calc = calculate(meats, currentMeatId, currentCut, currentState, weightCheck.grams, weightUnit.value);
  if (!calc.ok) {
    weightError.textContent = calc.error;
    weightInput.focus();
    return;
  }
  weightError.textContent = "";

  const item = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    meatId: currentMeatId,
    name: entry.name,
    cut: entry.cut,
    state: currentState,
    weight: weightCheck.grams,
    unit: weightUnit.value,
    grams: calc.grams,
    protein: calc.protein,
    kcal: calc.kcal,
    fat: calc.fat
  };
  items.push(item);
  justAdded.add(item.id);
  saveAndRenderList();
  updateResult();
});

btnClear.addEventListener("click", () => {
  if (!items.length) return;
  if (!confirm("Clear the whole list?")) return;
  items = [];
  saveAndRenderList();
  updateResult();
});

/* ------------------------------------------------------------------ */
/*  List rendering                                                    */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/*  List rendering                                                    */
/* ------------------------------------------------------------------ */

/**
 * Persist the list to localStorage, then re-render.
 */
function saveAndRenderList() {
  saveList(items);
  renderList();
}

function renderList() {
  listEl.innerHTML = "";

  if (items.length === 0) {
    listEmpty.style.display = "block";
    totProtein.textContent = "0";
    totKcal.textContent = "0";
    totFat.textContent = "0";
    return;
  }

  listEmpty.style.display = "none";

  const totals = roundTotals(totalResults(items));

  items.forEach((item) => {
    const group = groupOf(item.meatId);
    const emoji = GROUP_EMOJI[group] || GROUP_EMOJI.Custom;
    const isNew = justAdded.has(item.id);
    const li = document.createElement("li");
    li.className = `item item--group-${groupSlug(group)}${isNew ? " item--new" : ""}`;
    li.innerHTML = `
      <div class="item__icon" aria-hidden="true">${emoji}</div>
      <div class="item__info">
        <span class="item__name">${escapeHtml(item.name)} — ${escapeHtml(item.cut)}</span>
        <span class="item__detail">${item.state} · ${item.weight} ${item.unit} (${item.grams.toFixed(0)} g)</span>
      </div>
      <div class="item__macro">
        <span class="macro macro--protein">${item.protein.toFixed(1)} g</span>
        <span class="macro macro--kcal">${Math.round(item.kcal)} kcal</span>
        <span class="macro macro--fat">${item.fat.toFixed(1)} g fat</span>
      </div>
      <button class="item__remove" data-id="${item.id}" title="Remove">&times;</button>
    `;
    listEl.appendChild(li);
  });
  justAdded.clear();

  totProtein.textContent = totals.protein.toFixed(1);
  totKcal.textContent = totals.kcal.toLocaleString();
  totFat.textContent = totals.fat.toFixed(1);

  // Remove buttons
  listEl.querySelectorAll(".item__remove").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      items = items.filter((i) => i.id !== id);
      saveAndRenderList();
    });
  });
}

/* ------------------------------------------------------------------ */
/*  Custom meats manager (view + delete saved custom meats)           */
/* ------------------------------------------------------------------ */

function renderCustomMeats() {
  customMeatsList.innerHTML = "";
  const custom = loadCustomMeats();

  if (custom.length === 0) {
    customMeatsEmpty.style.display = "block";
    return;
  }
  customMeatsEmpty.style.display = "none";

  custom.forEach((m) => {
    const li = document.createElement("li");
    li.className = `item item--group-custom`;
    li.innerHTML = `
      <div class="item__icon" aria-hidden="true">${GROUP_EMOJI.Custom}</div>
      <div class="item__info">
        <span class="item__name">${escapeHtml(m.name)} — ${escapeHtml(m.cut)}</span>
        <span class="item__detail">Custom · ${m.protein} g protein · ${m.kcal} kcal · ${m.fat} g fat per 100 g</span>
      </div>
      <button class="item__remove" data-id="${m.id}" title="Remove">&times;</button>
    `;
    customMeatsList.appendChild(li);
  });

  customMeatsList.querySelectorAll(".item__remove").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      removeCustomMeat(id);
      // Remove from running meats array so it disappears from the picker
      meats = meats.filter((m) => m.id !== id);
      renderMeatSelect();
      renderCuts();
      renderCustomMeats();
      // If the currently selected meat was just removed, reset selection
      if (currentMeatId === id && meats.length > 0) {
        currentMeatId = meats[0].id;
        currentCut = meats[0].cut;
        meatSelect.value = currentMeatId;
        updateResult();
      }
    });
  });
}

/* ------------------------------------------------------------------ */
/*  Custom meat                                                       */
/* ------------------------------------------------------------------ */

btnSaveCustom.addEventListener("click", () => {
  const name = cName.value.trim();
  const cut = cCut.value.trim();
  const protein = Number(cProtein.value.trim());
  const kcal = Number(cKcal.value.trim());
  const fat = Number(cFat.value.trim());

  if (!name || !cut) {
    customMsg.textContent = "Please enter a name and cut.";
    customMsg.className = "custom-msg err";
    return;
  }
  if (!Number.isFinite(protein) || protein < 0 ||
      !Number.isFinite(kcal) || kcal < 0 ||
      !Number.isFinite(fat) || fat < 0) {
    customMsg.textContent = "Enter valid non-negative numbers for protein, kcal and fat.";
    customMsg.className = "custom-msg err";
    return;
  }

  const id = makeCustomId(name, cut);
  const meat = { id, name, cut, protein, kcal, fat };
  const ok = addCustomMeat(meat);
  if (!ok) {
    customMsg.textContent = "Could not save (storage full or blocked).";
    customMsg.className = "custom-msg err";
    return;
  }

  // Add to running list and re-render
  meats.push(customToEntry(meat));
  renderMeatSelect();
  renderCustomMeats();
  currentMeatId = id;
  currentCut = cut;
  meatSelect.value = id;
  updateResult();

  cName.value = "";
  cCut.value = "";
  cProtein.value = "";
  cKcal.value = "";
  cFat.value = "";
  customMsg.textContent = "Saved! Your custom meat stays on this device.";
  customMsg.className = "custom-msg ok";
});

/* ------------------------------------------------------------------ */
/*  PWA install hint                                                  */
/* ------------------------------------------------------------------ */

let deferredInstallPrompt = null;

window.addEventListener("beforeinstallprompt", (e) => {
  // Prevent the browser's own automatic prompt; we show our banner instead.
  e.preventDefault();
  deferredInstallPrompt = e;
  if (installHint) installHint.style.display = "flex";
});

btnInstall?.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  const choice = await deferredInstallPrompt.prompt();
  deferredInstallPrompt = null;
  if (installHint) installHint.style.display = "none";
});

btnInstallDismiss?.addEventListener("click", () => {
  if (installHint) installHint.style.display = "none";
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  if (installHint) installHint.style.display = "none";
});

/* ------------------------------------------------------------------ */
/*  Service worker                                                    */
/* ------------------------------------------------------------------ */

async function registerSW() {
  if ("serviceWorker" in navigator) {
    try {
      await navigator.serviceWorker.register("sw.js");
      console.log("Service worker registered");
    } catch (e) {
      console.error("Service worker registration failed:", e);
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Escape helper                                                     */
/* ------------------------------------------------------------------ */

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/* ------------------------------------------------------------------ */
/*  Boot                                                              */
/* ------------------------------------------------------------------ */

loadData();
registerSW();
