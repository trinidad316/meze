# Meze — CLAUDE.md

## Stack
- **Expo + React Native** (expo-router, file-based routing)
- **Storage:** `AsyncStorage` — key `med_diet_prefs`
- **API:** Anthropic `/v1/messages`, model `claude-sonnet-4-6`, via local Express proxy (`server/index.mjs` on port 3001)
- **Styling:** `StyleSheet.create` inline styles only

## User Profile (injected into every API call)
- Sjögren's syndrome — all food must be moist, no dry/crumbly textures
- Anti-inflammatory Mediterranean diet, high protein, GI-gentle
- Low spice, light dairy, lives alone (ingredient reuse critical)
- Flavor-forward: herbs, lemon, garlic, olive oil, capers, olives
- Appliances: cast iron, sheet pan/oven, stovetop, blender, Cuisinart GR-6S Contact Griddler (smokeless grill, contact grill, panini press, full grill, full griddle, half grill/half griddle) — no Instant Pot
- Proteins: chicken, salmon, eggs, turkey, legumes

## App Flow
1. **Suggest** — per-slot on-demand API call returns 3 options (~500 tokens)
2. **Select** — user picks one option per slot; selection persists to `AsyncStorage`
3. **More** — per-slot API call for 3 fresh options, excluding already-shown (~500 tokens)
4. **Get Recipe** — full recipe of selected meal (~900 tokens); cached in SQLite `recipes` table by meal name, "NEW RECIPE" regenerates
5. **Shopping List** — one API call (up to 2500 output tokens, compact meal-number tags) from selected meals' cached recipe ingredients (fallback: key_ingredients); saved in SQLite `shopping_cart` with check marks. Suggestions also see already-selected meals' key_ingredients to encourage reuse

## Meal Slots
`breakfast` · `midmorning` · `lunch` · `afternoon` · `dinner` (× 3 days) + Specials tab: breakfast/lunch/dinner weekend project meals (clearly longer than everyday meals, no time limit), plus Meal Prep (homemade staples)

## API Schemas

**Suggestions** response per option:
```json
{ "id", "name", "description", "active_minutes", "keeps" (meal prep only), "key_ingredients": ["2-3 fresh items"] }
```

**Recipe** response:
```json
{ "prep_time", "appliance", "ingredients", "instructions", "chef_tips", "lesson", "fun_fact" }
```

**Shopping list** response (items tagged by meal):
```json
{ "produce": [{ "item": "...", "for": ["meal"] }], "protein": [...], "dairy": [...], "pantry": [...] }
```

## Prefs Shape
```js
{ selections: { "day0_breakfast": { id, name, description, active_minutes, key_ingredients }, ... } }
```
Ratings (`{ name: stars }`) live in SQLite; last 10 favorites/liked/disliked are derived from them and injected into the system prompt.

## Files
```
app/_layout.jsx              root layout (expo-router)
app/index.jsx                MealPlanner screen — imports from src/
src/constants.js             SLOTS, DAYS, model/API constants
src/rules.js                 rules + staples + default time budgets (gear icon popup, feeds prompts)
src/plan.js                  plan helpers: slot labels, applying swaps
src/prompts.js               system/user prompt builders (profile built from rules.js)
src/storage.js               loadPrefs, savePrefs, loadBudgets, saveBudgets, loadOptions, saveOptions (AsyncStorage; keys `meze_time_budgets`, `meze_slot_options` = saved suggestions)
src/api.js                   fetchOptions, fetchRecipe, fetchShoppingList
src/styles.js                colors + StyleSheet
src/components/MealSlot.jsx
src/components/RecipeView.jsx
src/components/ShoppingList.jsx
src/components/SpecialsSlots.jsx
src/components/RulesView.jsx   rules + staples content
src/components/OptimizePlan.jsx  sparkle-icon popup: suggests swaps, applies them, rebuilds the cart
src/components/Sheet.jsx       bottom-sheet popup (cart, rules)
src/components/IconButton.jsx  header icon buttons (reset, rules, cart)
src/components/MealJournal.jsx per-meal notes + cooked counter (SQLite `meal_journal`)
server/app.mjs               Express API: Claude proxy + SQLite (node:sqlite); shared by dev and the packaged app
server/index.mjs             dev entry: loads .env, DB at data/meze.db, port 3001
scripts/update-app.sh        build + install Meze.app into /Applications (pnpm update:app)
scripts/export-db.mjs        consistent copy of a SQLite db (used for first-run data import)
electron/main.js             Electron entry — handles dev + packaged modes
electron/launch.js           Dev launcher (waits 5s, spawns Electron)
electron/launch.command      macOS double-click launcher
.env                         ANTHROPIC_API_KEY
```

## Dev
```bash
pnpm dev        # proxy + expo (browser)
pnpm app        # proxy + expo + electron window
pnpm build:app  # expo export + electron-builder → release/mac-arm64/Meze.app
pnpm update:app # build, then install into /Applications and relaunch (copies data/meze.db on first install)
```
