# Developing Meze

Expo (React Native web) front end, a small Express API with SQLite, and Electron for the desktop app. Meal suggestions come from the Anthropic API.

## Setup

```bash
cp .env.example .env     # add ANTHROPIC_API_KEY
pnpm install
pnpm dev                 # API (port 3001) + Expo in the browser
pnpm app                 # API + Expo + an Electron window
```

Requires Node 22.5+ (the server uses the built-in `node:sqlite`). Tested on Node 24.

## Scripts

| Script | What it does |
|---|---|
| `pnpm dev` | API + Expo web |
| `pnpm app` | API + Expo + Electron window |
| `pnpm server` | API only |
| `pnpm build:app` | `expo export` + `electron-builder` → `release/mac-arm64/Meze.app` |
| `pnpm update:app` | Build, quit Meze, install into `/Applications`, relaunch |

`pnpm update:app` also copies `data/meze.db` into the app's data folder on the first install, and never overwrites an existing database.

## Layout

```
app/                     expo-router screens (index.jsx is the planner)
src/rules.js             rules, staples, default time limits (single source)
src/prompts.js           every prompt, built from rules.js
src/api.js               Claude calls, DB calls, response validation
src/plan.js              plan helpers (labels, applying optimizer swaps)
src/storage.js           AsyncStorage: selections, time limits, saved suggestions
src/components/          MealSlot, SpecialsSlots, RecipeView, MealJournal,
                         ShoppingList, OptimizePlan, RulesView, Sheet, IconButton
server/app.mjs           Express API + SQLite, shared by dev and the packaged app
server/index.mjs         dev entry (loads .env, DB at data/meze.db)
electron/main.js         window; in packaged mode starts the API and a static server
scripts/                 update-app.sh, export-db.mjs
```

To change what Claude is told about the user, edit `src/rules.js`. The Rules popup and the prompts both read it.

## API (port 3001)

| Route | Purpose |
|---|---|
| `POST /api/claude` | Proxy to Anthropic `/v1/messages` (keeps the key off the client) |
| `GET /api/meals/history` | `{ ratings }`, oldest first |
| `POST /api/meals/select`, `/api/meals/rate` | Log a pick, set a 0–5 rating |
| `GET/POST /api/recipes` | Recipe cache, keyed by lowercased meal name |
| `GET/POST /api/journal` | Per-meal notes and cooked counter |
| `GET/PUT/DELETE /api/cart` | The saved shopping list with check marks |

## Data

- **SQLite** (`data/meze.db` in dev, `~/Library/Application Support/Meze/meze.db` in the app; ignored by git): ratings, history, recipe cache, journal, cart.
- **AsyncStorage** (per device): current picks, time limits, saved suggestions.
- Set `MEZE_DATA_DIR` to point the packaged app at a different data folder.

## Desktop app

The packaged app bundles the compiled web UI and `server/app.mjs`, serves the UI on `:8081` and the API on `:3001`, and reads `.env` from the bundle. Rebuild to change the API key. The build is unsigned.

## Models and cost

Set in `src/constants.js` (`CLAUDE_MODEL`). Rough cost per action, assuming Sonnet pricing (estimates, not measured):

| Action | Approx. cost |
|---|---|
| Suggestions for a slot | $0.008 |
| New recipe (then cached) | $0.014 |
| Build shopping list | $0.015–0.02 |
| Optimize plan | $0.02 |

A busy week is roughly $0.40–0.50. Output tokens dominate the cost, so the number of calls matters more than prompt length.

## Versioning

Releases use [release-please](https://github.com/googleapis/release-please). Pushes to `main` open or update a Release PR. Use semantic commit and PR titles:

| Prefix | Bump |
|---|---|
| `fix:` | patch |
| `feat:` | minor |
| `feat!:` or `BREAKING CHANGE:` | major |
| `chore:`, `refactor:`, `docs:` | none |
