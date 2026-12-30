# Meat Protein Calculator

An installable Progressive Web App (PWA) that calculates **protein (g), calories (kcal) and fat (g)** for meat by weight. Works on desktop and phone, fully offline after the first visit, with no external CDNs, fonts or APIs.

## Features

- Pick a meat from a searchable list (typing filters it)
- Choose the cut and whether the weight is raw or cooked
- Enter weight in grams, kilograms, ounces or pounds
- See protein, calories and fat update as you type
- Add several meats to a combined list with totals
- Remove one item or clear the whole list
- **Your combined list is saved on your device** and survives closing/refreshing
- Add your own custom meat; view and delete saved custom meats; they persist after closing
- Fully offline after first visit (service worker caches all files incl. `meats.json`)
- Installable on Windows, Mac, Android and iPhone

## Data

All nutrition values are stored **per 100 g** in `meats.json`, which you can edit. Values come from **USDA FoodData Central** and each entry records its source ID (`fdcId`). Entries I could not verify against USDA are left out entirely — nothing is guessed or invented.

Verified entries (source: USDA FoodData Central):

| Meat | Cut | fdcId | Protein /100g | kcal /100g | Fat /100g |
|------|-----|-------|---------------|------------|-----------|
| Chicken | Breast | 2646170 | 22.5 g | 106 | 1.93 g |
| Chicken | Thigh | 2646171 | 18.6 g | 144 | 7.92 g |
| Chicken | Wing | 2727568 | 18.4 g | 168 | 10.6 g |
| Chicken | Drumstick | 2727566 | 18.4 g | 130 | 5.94 g |
| Beef | Lean ground | 2705853 | 18.44 g | 213 | 14.88 g |
| Beef | Sirloin | 2727574 | 22.0 g | 140 | 5.71 g |
| Beef | Ribeye | 2646172 | 18.7 g | 254 | 20.0 g |
| Beef | Brisket | 2705851 | 29.41 g | 231 | 12.04 g |
| Pork | Loin | 2646168 | 21.1 g | 168 | 9.47 g |
| Salmon | Fillet | 2706284 | 20.44 g | 188 | 11.16 g |
| Egg | Whole | 171287 | 12.56 g | 143 | 9.51 g |

**Not yet included** (I could not verify these against USDA before building): pork belly, pork shoulder, pork ribs, duck, goat, lamb, turkey, frog, tilapia, snakehead, catfish, tuna, shrimp, squid, crab. You can add any of these yourself as a custom meat using the "Add your own meat" form, and they'll persist on your device.

Edit `meats.json` directly to add, change or remove entries. Values are per 100 g.

## Project structure

```
index.html        # App shell
manifest.json     # PWA install manifest
sw.js             # Service worker (offline cache)
meats.json        # Per-100g nutrition data + USDA source IDs
css/app.css       # Responsive, touch-friendly styles
js/calc.js        # Pure calculation logic (no DOM) — unit tested
js/app.js         # UI glue
js/storage.js     # Custom meat persistence (localStorage)
tests/calc.test.js# Unit tests for calc.js — run with `node tests/calc.test.js`
icons/            # Generated PNG icons (192, 512, 180)
README.md         # This file
```

## How to run

No build step, no dependencies. Just open `index.html` in a browser, or serve it locally:

```bash
# Using Python
python -m http.server 8000

# Using Node
npx http-server -p 8000

# Then open http://localhost:8000
```

Service workers only register on `localhost` or HTTPS, so use a local server to test offline mode.

## Run the unit tests

```bash
node tests/calc.test.js
```

All tests cover unit conversion, weight validation, raw/cooked lookup, totals, and edge cases (empty, negative, zero, non-number weights, unknown units/meats).

## Host on GitHub Pages (free)

You said you'll handle hosting yourself — here's the quick version:

1. Create a new repo on GitHub and push this folder.
2. In the repo, go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **Deploy from a branch** and choose `main` (or `master`) with folder `/ (root)`.
4. Save. Your site will be live at `https://<your-user>.github.io/<repo>/`.

Because all paths are root-relative (`/css/app.css`, `/meats.json`, etc.), GitHub Pages serves them correctly from the repo root. If you host under a subdirectory instead of the root, change the paths in `index.html`, `manifest.json` and `sw.js` to match.

## Install on each device

### Android (Chrome)
Visit the site, then tap the menu (⋮) → **Add to Home screen**. The app installs with its own icon and opens standalone.

### iPhone (Safari)
Visit the site, tap the **Share** button, then **Add to Home Screen**. It opens full-screen without Safari chrome.

### Windows / Mac (Chrome or Edge)
Visit the site. An install icon appears in the address bar (or menu → **Install app**). It installs as a desktop app with its own window.

### Offline
After the first visit, the service worker caches `index.html`, CSS, JS, `meats.json` and icons. Close the app, turn on airplane mode, and reopen — everything still works, including your custom meats (stored in localStorage).

## Notes

- No external dependencies, no CDN, no API keys. The USDA data was fetched once at build time and baked into `meats.json`.
- Calculation logic (`js/calc.js`) is fully separated from the UI (`js/app.js`) so it can be tested independently.
- Weights are validated: empty, negative, zero or non-number values show a clear message and no calculation runs.
- Custom meats are stored in `localStorage` (per device/browser). Clearing site data removes them.

## License

MIT. Use freely.
