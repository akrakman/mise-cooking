# Mise — Smart Meal Prep, Recipe Catalogue & Grocery Trip Planner

A mobile-friendly web app, PWA, and Capacitor Android-ready cooking assistant that plans your weekly menu around your daily **protein** and **fiber** goals (plus full macros) and auto-generates an aisle-grouped grocery trip.

## Core Features

- **Weekly Menu Trio Generator**: Automatically selects **1 Simple**, **1 Medium**, and **1 Difficult** recipe scaled for batch cooking, paired with 2–5 minute **Daily Quick Staples** to close remaining daily protein and fiber gaps.
- **Lock, Swap & Batch Scale**: Lock recipes you love, shuffle or pick alternatives per difficulty tier, and adjust batch servings with live updates to both daily macros and grocery quantities.
- **Auto-Merged Grocery Trip**: Combines duplicate ingredients across all recipes and staples with smart unit conversion (`tsp` → `tbsp` → `cup`, `oz` → `lb`), groups them by store aisle, tracks estimated trip cost, supports persistent "Always-in-Pantry" auto-skipping, and exports a clean copyable checklist.
- **24-Recipe Curated Catalogue + Custom Recipes**: Search by title, cuisine, or ingredient; filter by difficulty, dietary needs (vegetarian, vegan, gluten-free, dairy-free, nut-free, budget-friendly), or favorites; and create your own custom recipes.
- **Interactive Cook Mode**: Dynamic serving scaler, ingredient prep checkboxes, and clickable per-step countdown timers.

## Running Locally

```bash
# Start dev server (Desktop & local Wi-Fi mobile)
npm run dev

# Production build
npm run build

# Sync web assets to Android Capacitor project
npm run cap:sync
```
