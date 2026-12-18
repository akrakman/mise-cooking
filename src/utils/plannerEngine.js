import { DEFAULT_OWNED_EQUIPMENT, getMissingEquipment } from '../data/equipment.js';

export const DIFFICULTIES = ['simple', 'medium', 'difficult'];

export const DIFFICULTY_META = {
  simple: {
    label: 'Simple',
    subtitle: 'Weeknight quick anchor',
    timeHint: '10–25 min',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-600',
    defaultServingsFor5Days: 4,
    defaultServingsFor7Days: 6,
  },
  medium: {
    label: 'Medium',
    subtitle: 'Midweek flavor hero',
    timeHint: '30–45 min',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-600',
    defaultServingsFor5Days: 4,
    defaultServingsFor7Days: 4,
  },
  difficult: {
    label: 'Difficult',
    subtitle: 'Weekend showstopper',
    timeHint: '50–85 min',
    badgeClass: 'bg-[#FBECE6] text-[#9E3D1C] border-[#F0C8B8]',
    dotClass: 'bg-[#C85A32]',
    defaultServingsFor5Days: 2,
    defaultServingsFor7Days: 4,
  },
};

export function matchesPreferences(item, preferences = {}) {
  const {
    dietary = [],
    maxPrepTime = null,
    equipment = DEFAULT_OWNED_EQUIPMENT,
    onlyOwnedEquipment = true,
  } = preferences;
  const tags = item.dietary || [];

  // Keep non-macro comfort recipes out of automatic macro meal planning unless explicitly selected
  if (item.nonMacro && !dietary.includes('non-macro')) {
    return false;
  }

  for (const req of dietary) {
    if (!tags.includes(req)) {
      return false;
    }
  }

  if (onlyOwnedEquipment && item.equipment && item.equipment.length > 0) {
    const missing = getMissingEquipment(item, equipment);
    if (missing.length > 0) {
      return false;
    }
  }

  if (maxPrepTime && item.prepTime !== undefined) {
    const total = (item.prepTime || 0) + (item.cookTime || 0);
    if (item.difficulty && total > maxPrepTime) {
      return false;
    }
  }

  return true;
}

export function getDefaultServings(difficulty, days = 5, householdSize = 1) {
  const base =
    days >= 7
      ? DIFFICULTY_META[difficulty].defaultServingsFor7Days
      : DIFFICULTY_META[difficulty].defaultServingsFor5Days;
  return base * householdSize;
}

/**
 * Computes daily average nutrition covered by the 3 weekly recipes
 * and the exact remaining daily macros needed to hit the user's targets.
 */
export function computePlanNutrition(weeklyPlan, allRecipes, goals) {
  const days = Math.max(1, Number(goals.days) || 5);
  const householdSize = Math.max(1, Number(goals.householdSize) || 1);
  const personDays = days * householdSize;

  const recipeMap = new Map(allRecipes.map((r) => [r.id, r]));

  const cookedTotals = { calories: 0, protein: 0, fiber: 0, carbs: 0, fat: 0, servings: 0, cost: 0 };

  for (const diff of DIFFICULTIES) {
    const slot = weeklyPlan?.slots?.[diff];
    if (!slot || !slot.recipeId) continue;
    const recipe = recipeMap.get(slot.recipeId);
    if (!recipe) continue;
    const servings = Math.max(0, Number(slot.servings) || 0);
    cookedTotals.servings += servings;
    cookedTotals.calories += (recipe.nutrition.calories || 0) * servings;
    cookedTotals.protein += (recipe.nutrition.protein || 0) * servings;
    cookedTotals.fiber += (recipe.nutrition.fiber || 0) * servings;
    cookedTotals.carbs += (recipe.nutrition.carbs || 0) * servings;
    cookedTotals.fat += (recipe.nutrition.fat || 0) * servings;
    cookedTotals.cost += (recipe.costPerServing || 0) * servings;
  }

  const daily = {
    calories: Math.round(cookedTotals.calories / personDays),
    protein: Math.round(cookedTotals.protein / personDays),
    fiber: Math.round(cookedTotals.fiber / personDays),
    carbs: Math.round(cookedTotals.carbs / personDays),
    fat: Math.round(cookedTotals.fat / personDays),
    mealsPerDay: Number((cookedTotals.servings / personDays).toFixed(1)),
    costPerDay: Number((cookedTotals.cost / personDays).toFixed(2)),
  };

  const remaining = {
    calories: Math.max(0, Math.round((goals.calories || 0) - daily.calories)),
    protein: Math.max(0, Math.round((goals.protein || 0) - daily.protein)),
    fiber: Math.max(0, Math.round((goals.fiber || 0) - daily.fiber)),
    carbs: Math.max(0, Math.round((goals.carbs || 0) - daily.carbs)),
    fat: Math.max(0, Math.round((goals.fat || 0) - daily.fat)),
  };

  const proteinPct = goals.protein > 0 ? Math.round((daily.protein / goals.protein) * 100) : 100;
  const fiberPct = goals.fiber > 0 ? Math.round((daily.fiber / goals.fiber) * 100) : 100;
  const caloriesPct = goals.calories > 0 ? Math.round((daily.calories / goals.calories) * 100) : 100;

  return {
    daily,
    remaining,
    totalCookedServings: cookedTotals.servings,
    proteinPct,
    fiberPct,
    caloriesPct,
  };
}

/**
 * Scores a candidate recipe for how well it contributes to daily protein & fiber density goals.
 */
function scoreRecipeForGoals(recipe, goals, usedCuisines = new Set(), previousIds = new Set()) {
  const targetProteinPerMeal = (goals.protein || 145) * 0.31;
  const targetFiberPerMeal = (goals.fiber || 38) * 0.31;
  const targetCalPerMeal = (goals.calories || 2050) * 0.28;

  const pScore =
    1 - Math.min(1, Math.abs(recipe.nutrition.protein - targetProteinPerMeal) / Math.max(20, targetProteinPerMeal));
  const fScore =
    1 - Math.min(1, Math.abs(recipe.nutrition.fiber - targetFiberPerMeal) / Math.max(8, targetFiberPerMeal));
  const cScore =
    1 - Math.min(1, Math.abs(recipe.nutrition.calories - targetCalPerMeal) / Math.max(250, targetCalPerMeal));

  let score = pScore * 45 + fScore * 40 + cScore * 15;

  if (usedCuisines.has(recipe.cuisine)) {
    score -= 10;
  }

  if (previousIds.has(recipe.id)) {
    score -= 22;
  }

  score += Math.random() * 14;
  return score;
}

/**
 * Generates a weekly trio (Simple + Medium + Difficult) matching dietary & equipment preferences.
 */
export function generateWeeklyPlan(allRecipes, goals, preferences = {}, currentPlan = null) {
  const days = Math.max(1, Number(goals.days) || 5);
  const householdSize = Math.max(1, Number(goals.householdSize) || 1);

  const previousIds = new Set(
    DIFFICULTIES.map((d) => currentPlan?.slots?.[d]?.recipeId).filter(Boolean)
  );
  const usedCuisines = new Set();
  const slots = {};

  for (const diff of DIFFICULTIES) {
    const existingSlot = currentPlan?.slots?.[diff];
    if (existingSlot?.locked && existingSlot?.recipeId) {
      const lockedRecipe = allRecipes.find((r) => r.id === existingSlot.recipeId);
      if (lockedRecipe) {
        usedCuisines.add(lockedRecipe.cuisine);
        slots[diff] = { ...existingSlot };
        continue;
      }
    }

    const byDifficulty = allRecipes.filter((r) => r.difficulty === diff);
    let eligible = byDifficulty.filter((r) => matchesPreferences(r, preferences));
    let relaxed = false;

    if (eligible.length === 0) {
      eligible = byDifficulty.filter((r) =>
        matchesPreferences(r, {
          dietary: preferences?.dietary || [],
          equipment: preferences?.equipment || DEFAULT_OWNED_EQUIPMENT,
          onlyOwnedEquipment: preferences?.onlyOwnedEquipment ?? true,
        })
      );
      relaxed = true;
    }
    if (eligible.length === 0) {
      eligible = byDifficulty.filter((r) =>
        matchesPreferences(r, {
          dietary: preferences?.dietary || [],
          onlyOwnedEquipment: false,
        })
      );
      relaxed = true;
    }
    if (eligible.length === 0) {
      eligible = byDifficulty;
      relaxed = true;
    }

    const ranked = eligible
      .map((recipe) => ({
        recipe,
        score: scoreRecipeForGoals(recipe, goals, usedCuisines, previousIds),
      }))
      .sort((a, b) => b.score - a.score);

    const chosen = ranked[0]?.recipe || allRecipes[0];
    usedCuisines.add(chosen.cuisine);

    slots[diff] = {
      recipeId: chosen.id,
      servings: existingSlot?.servings || getDefaultServings(diff, days, householdSize),
      locked: false,
      relaxedFilter: relaxed,
    };
  }

  return {
    slots,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Returns ranked swap alternatives for a single difficulty slot.
 */
export function getSwapAlternatives(difficulty, currentRecipeId, allRecipes, goals, preferences = {}) {
  const byDiff = allRecipes.filter((r) => r.difficulty === difficulty && r.id !== currentRecipeId);
  let eligible = byDiff.filter((r) => matchesPreferences(r, preferences));
  if (eligible.length === 0) {
    eligible = byDiff;
  }

  return eligible
    .map((recipe) => ({
      recipe,
      score: scoreRecipeForGoals(recipe, goals, new Set(), new Set()),
    }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.recipe);
}
