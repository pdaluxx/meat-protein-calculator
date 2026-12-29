/* ========================================================================
   Meat Protein Calculator — custom meat storage (localStorage)
   ======================================================================== */

const STORAGE_KEY = "meatProteinCustomMeats";
const LIST_STORAGE_KEY = "meatProteinList";

export function loadCustomMeats() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidCustomMeat);
  } catch (e) {
    return [];
  }
}

export function saveCustomMeats(meats) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(meats));
    return true;
  } catch (e) {
    return false;
  }
}

export function addCustomMeat(meat) {
  const meats = loadCustomMeats();
  meats.push(meat);
  const ok = saveCustomMeats(meats);
  return ok;
}

export function removeCustomMeat(id) {
  const meats = loadCustomMeats().filter((m) => m.id !== id);
  return saveCustomMeats(meats);
}

function isValidCustomMeat(m) {
  return (
    m &&
    typeof m.id === "string" &&
    typeof m.name === "string" &&
    typeof m.cut === "string" &&
    typeof m.protein === "number" &&
    typeof m.kcal === "number" &&
    typeof m.fat === "number" &&
    m.per100g &&
    typeof m.per100g.protein === "number"
  );
}

/**
 * Build a per-100g block compatible with calc.js lookup for a custom meat.
 * Custom meats are raw-only (no cooked variant).
 */
export function customToEntry(m) {
  return {
    id: m.id,
    name: m.name,
    cut: m.cut,
    group: "Custom",
    fdcId: null,
    source: "Custom entry (saved on your device)",
    per100g: { protein: m.protein, kcal: m.kcal, fat: m.fat },
    rawPer100g: { protein: m.protein, kcal: m.kcal, fat: m.fat },
    cookedPer100g: null,
    cookedFdcId: null
  };
}

export function makeCustomId(name, cut) {
  const base = `${name}-${cut}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-+$/, "");
  return base + "-" + Date.now().toString(36);
}

/* ------------------------------------------------------------------ */
/*  Combined list persistence                                         */
/* ------------------------------------------------------------------ */

/**
 * Load the saved combined list from localStorage.
 * Each item: { id, meatId, name, cut, state, weight, unit, grams, protein, kcal, fat }
 */
export function loadList() {
  try {
    const raw = localStorage.getItem(LIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (i) =>
        i &&
        typeof i.id === "string" &&
        typeof i.name === "string" &&
        typeof i.cut === "string" &&
        typeof i.state === "string" &&
        typeof i.weight === "number" &&
        typeof i.unit === "string" &&
        typeof i.protein === "number" &&
        typeof i.kcal === "number" &&
        typeof i.fat === "number"
    );
  } catch (e) {
    return [];
  }
}

/**
 * Save the combined list to localStorage.
 */
export function saveList(items) {
  try {
    localStorage.setItem(LIST_STORAGE_KEY, JSON.stringify(items));
    return true;
  } catch (e) {
    return false;
  }
}
