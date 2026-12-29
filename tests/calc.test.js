// Unit tests for js/calc.js (pure logic, no DOM)
// Run:  node tests/calc.test.js

import {
  calculate,
  convertToGrams,
  validateWeight,
  lookupPer100g,
  totalResults,
  roundTotals,
  UNITS,
  STATES
} from "../js/calc.js";

// meats.json shape (minimal fixtures mirroring the real file)
const meats = [
  {
    id: "chicken-breast",
    name: "Chicken",
    cut: "Breast",
    group: "Poultry",
    fdcId: 2646170,
    source: "USDA FoodData Central - Chicken, breast, boneless, skinless, raw",
    per100g: { protein: 22.5, kcal: 106, fat: 1.93 },
    rawPer100g: { protein: 22.5, kcal: 106, fat: 1.93 },
    cookedPer100g: { protein: 30.22, kcal: 161, fat: 3.52 },
    cookedFdcId: 2705956
  },
  {
    id: "salmon",
    name: "Salmon",
    cut: "Fillet",
    group: "Fish & Seafood",
    fdcId: 2706284,
    source: "USDA FoodData Central - Fish, salmon, raw",
    per100g: { protein: 20.44, kcal: 188, fat: 11.16 },
    rawPer100g: { protein: 20.44, kcal: 188, fat: 11.16 },
    cookedPer100g: null,
    cookedFdcId: null
  },
  {
    id: "beef-ribeye",
    name: "Beef",
    cut: "Ribeye",
    group: "Beef",
    fdcId: 2646172,
    source: "USDA FoodData Central - Beef, ribeye, steak, boneless, choice, raw",
    per100g: { protein: 18.7, kcal: 254, fat: 20.0 },
    rawPer100g: { protein: 18.7, kcal: 254, fat: 20.0 },
    cookedPer100g: null,
    cookedFdcId: null
  }
];

let passes = 0;
let failures = 0;

function assert(condition, message) {
  if (condition) {
    passes++;
  } else {
    failures++;
    console.error("FAIL: " + message);
  }
}

function assertClose(actual, expected, message, tolerance = 0.01) {
  assert(Math.abs(actual - expected) <= tolerance, message + ` (got ${actual}, expected ~${expected})`);
}

/* -------------------- convertToGrams -------------------- */

assertClose(convertToGrams(100, "g"), 100, "100 g -> 100 g");
assertClose(convertToGrams(1, "kg"), 1000, "1 kg -> 1000 g");
assertClose(convertToGrams(1, "oz"), 28.349523125, "1 oz -> 28.349523125 g");
assertClose(convertToGrams(1, "lb"), 453.59237, "1 lb -> 453.59237 g");
assert(convertToGrams("abc", "g") === null, "non-numeric -> null");
assert(convertToGrams(NaN, "g") === null, "NaN -> null");
assert(convertToGrams(100, "stone") === null, "unknown unit -> null");

/* -------------------- validateWeight -------------------- */

const vEmpty = validateWeight("");
assert(!vEmpty.ok && vEmpty.error, "empty -> invalid");

const vNeg = validateWeight("-5");
assert(!vNeg.ok && /zero|greater/i.test(vNeg.error), "negative -> invalid");

const vZero = validateWeight("0");
assert(!vZero.ok && /zero|greater/i.test(vZero.error), "zero -> invalid");

const vNaN = validateWeight("abc");
assert(!vNaN.ok && /valid number/i.test(vNaN.error), "non-number -> invalid");

const vOk = validateWeight("150");
assert(vOk.ok && vOk.grams === 150, "150 -> valid, 150 grams");

const vWithSpaces = validateWeight("  200  ");
assert(vWithSpaces.ok && vWithSpaces.grams === 200, "padded number trimmed OK");

/* -------------------- calculate -------------------- */

// Chicken breast raw, 200 g: protein 22.5*2=45, kcal 106*2=212, fat 1.93*2=3.86
const r1 = calculate(meats, "chicken-breast", "Breast", "raw", 200, "g");
assert(r1.ok, "chicken breast raw 200g ok");
assertClose(r1.protein, 45.0, "chicken breast raw 200g protein");
assertClose(r1.kcal, 212.0, "chicken breast raw 200g kcal");
assertClose(r1.fat, 3.86, "chicken breast raw 200g fat");

// Same but kg: 0.2 kg = 200 g -> same result
const r1kg = calculate(meats, "chicken-breast", "Breast", "raw", 0.2, "kg");
assert(r1kg.ok, "0.2 kg ok");
assertClose(r1kg.protein, r1.protein, "0.2 kg == 200 g protein");
assertClose(r1kg.kcal, r1.kcal, "0.2 kg == 200 g kcal");
assertClose(r1kg.fat, r1.fat, "0.2 kg == 200 g fat");

// oz: 1 oz = 28.349523125 g -> protein 22.5 * 0.28349523125 = 6.3786...
const r1oz = calculate(meats, "chicken-breast", "Breast", "raw", 1, "oz");
assert(r1oz.ok, "1 oz ok");
assertClose(r1oz.protein, 22.5 * (28.349523125 / 100), "1 oz protein");

// cooked chicken breast uses cookedPer100g: 30.22 protein, 161 kcal, 3.52 fat per 100g
const rCooked = calculate(meats, "chicken-breast", "Breast", "cooked", 100, "g");
assert(rCooked.ok, "cooked lookup ok");
assertClose(rCooked.protein, 30.22, "cooked protein uses cookedPer100g");
assertClose(rCooked.kcal, 161, "cooked kcal uses cookedPer100g");
assertClose(rCooked.fat, 3.52, "cooked fat uses cookedPer100g");

// invalid meat id
const rBadId = calculate(meats, "nope", "Breast", "raw", 100, "g");
assert(!rBadId.ok && /nutrition data/i.test(rBadId.error), "unknown meat id -> error");

// wrong cut
const rBadCut = calculate(meats, "chicken-breast", "Thigh", "raw", 100, "g");
assert(!rBadCut.ok && /nutrition data/i.test(rBadCut.error), "wrong cut -> error");

// invalid weight inside calculate
const rBadWeight = calculate(meats, "chicken-breast", "Breast", "raw", -10, "g");
assert(!rBadWeight.ok, "negative weight in calculate -> error");

// salmon raw 100 g: 20.44 protein, 188 kcal, 11.16 fat
const rSalmon = calculate(meats, "salmon", "Fillet", "raw", 100, "g");
assert(rSalmon.ok, "salmon ok");
assertClose(rSalmon.protein, 20.44, "salmon protein");
assertClose(rSalmon.kcal, 188, "salmon kcal");
assertClose(rSalmon.fat, 11.16, "salmon fat");

/* -------------------- lookupPer100g -------------------- */

const lp = lookupPer100g(meats, "chicken-breast", "Breast", "raw");
assert(lp && lp.protein === 22.5, "lookupPer100g raw returns raw block");

const lpCooked = lookupPer100g(meats, "chicken-breast", "Breast", "cooked");
assert(lpCooked && lpCooked.protein === 30.22, "lookupPer100g cooked returns cooked block");

assert(lookupPer100g(meats, "ghost", "Breast", "raw") === null, "lookupPer100g missing id -> null");
assert(lookupPer100g(meats, "chicken-breast", "Leg", "raw") === null, "lookupPer100g wrong cut -> null");

/* -------------------- totalResults / roundTotals -------------------- */

const results = [
  { ok: true, protein: 10, kcal: 100, fat: 5 },
  { ok: true, protein: 5, kcal: 50, fat: 2.5 }
];
const totals = totalResults(results);
assert(totals.protein === 15 && totals.kcal === 150 && totals.fat === 7.5, "totalResults sums correctly");

const rounded = roundTotals({ protein: 10.25, kcal: 100.6, fat: 5.04 });
assert(rounded.protein === 10.3, "roundTotals protein 1 decimal");
assert(rounded.kcal === 101, "roundTotals kcal whole");
assert(rounded.fat === 5.0, "roundTotals fat 1 decimal");

/* -------------------- constants -------------------- */

assert(UNITS.includes("g") && UNITS.includes("kg") && UNITS.includes("oz") && UNITS.includes("lb"), "UNITS has all four");
assert(STATES.includes("raw") && STATES.includes("cooked"), "STATES has raw and cooked");

/* -------------------- summary -------------------- */

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures === 0 ? 0 : 1);
