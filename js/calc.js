/* ========================================================================
   Meat Protein Calculator — calculation logic (pure, no DOM)
   ========================================================================

   All values are per 100 g. Weight may be entered in g, kg, oz or lb and is
   normalized to grams inside this module. Results are returned in g / kcal / g.

   Public API:
     calculate(meatId, cut, state, weight, unit) -> { ok, protein, kcal, fat, error? }
     convertToGrams(value, unit) -> number | null
     validateWeight(value) -> { ok, grams, error? }

   This module does not touch the DOM and has no external dependencies so it can
   be unit-tested in Node directly.
   ======================================================================== */

// Conversion factors to grams.
const GRAMS_PER = {
  g: 1,
  kg: 1000,
  oz: 28.349523125,
  lb: 453.59237
};

// Supported units (kept in sync with the UI).
const UNITS = ["g", "kg", "oz", "lb"];

// States the user can pick: raw or cooked.
const STATES = ["raw", "cooked"];

/* ------------------------------------------------------------------ */
/*  Unit conversion                                                   */
/* ------------------------------------------------------------------ */

/**
 * Convert a weight value in the given unit to grams.
 * Returns null if the value is not a finite number or the unit is unknown.
 */
export function convertToGrams(value, unit) {
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  const factor = GRAMS_PER[unit];
  if (typeof factor !== "number") return null;
  return num * factor;
}

/**
 * Validate and normalize a weight input.
 * Returns { ok: true, grams } or { ok: false, error }.
 */
export function validateWeight(value) {
  const trimmed = String(value).trim();
  if (trimmed === "") {
    return { ok: false, error: "Please enter a weight." };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return { ok: false, error: "Please enter a valid number." };
  }
  if (num <= 0) {
    return { ok: false, error: "Weight must be greater than zero." };
  }
  return { ok: true, grams: num }; // caller converts to grams with chosen unit
}

/* ------------------------------------------------------------------ */
/*  Data lookup                                                       */
/* ------------------------------------------------------------------ */

/**
 * Look up per-100g values for a meat entry given id, cut and state.
 * Returns the entry's per100g block (already state-aware) or null.
 */
export function lookupPer100g(meats, id, cut, state) {
  const entry = meats.find((m) => m.id === id);
  if (!entry) return null;
  if (entry.cut !== cut) return null;

  // If the user picked cooked and we have cooked values, use them;
  // otherwise fall back to the raw block (which is what per100g holds).
  if (state === "cooked" && entry.cookedPer100g) {
    return entry.cookedPer100g;
  }
  return entry.per100g || entry.rawPer100g || null;
}

/* ------------------------------------------------------------------ */
/*  Core calculation                                                  */
/* ------------------------------------------------------------------ */

/**
 * Calculate protein (g), kcal and fat (g) for a given meat/weight.
 *
 * @param {Array} meats      - array of meat entries (from meats.json + custom)
 * @param {string} id        - meat id
 * @param {string} cut       - cut name
 * @param {string} state     - "raw" or "cooked"
 * @param {number|string} weight - numeric weight
 * @param {string} unit      - "g" | "kg" | "oz" | "lb"
 * @returns {Object} { ok: true, protein, kcal, fat } or { ok: false, error }
 */
export function calculate(meats, id, cut, state, weight, unit) {
  // Validate weight first.
  const weightCheck = validateWeight(weight);
  if (!weightCheck.ok) {
    return { ok: false, error: weightCheck.error };
  }

  // Convert to grams using the chosen unit.
  const grams = convertToGrams(weightCheck.grams, unit);
  if (grams === null || !Number.isFinite(grams) || grams <= 0) {
    return { ok: false, error: "Could not convert weight to grams." };
  }

  // Look up per-100g values.
  const per100g = lookupPer100g(meats, id, cut, state);
  if (!per100g) {
    return { ok: false, error: "No nutrition data for this meat and cut." };
  }

  const factor = grams / 100;
  const protein = round(per100g.protein * factor);
  const kcal = round(per100g.kcal * factor);
  const fat = round(per100g.fat * factor);

  return { ok: true, protein, kcal, fat, grams };
}

/**
 * Round to 2 decimals just to clean up floating-point noise.
 * Display formatting (1 decimal / whole kcal) happens in the UI layer.
 */
function round(value) {
  return Math.round(value * 100) / 100;
}

/* ------------------------------------------------------------------ */
/*  Totals                                                            */
/* ------------------------------------------------------------------ */

/**
 * Sum an array of calculated results into totals.
 */
export function totalResults(results) {
  return results.reduce(
    (acc, r) => ({
      protein: acc.protein + r.protein,
      kcal: acc.kcal + r.kcal,
      fat: acc.fat + r.fat
    }),
    { protein: 0, kcal: 0, fat: 0 }
  );
}

/**
 * Round a totals object for display.
 */
export function roundTotals(totals) {
  return {
    protein: Math.round(totals.protein * 10) / 10,
    kcal: Math.round(totals.kcal),
    fat: Math.round(totals.fat * 10) / 10
  };
}

export { UNITS, STATES };
