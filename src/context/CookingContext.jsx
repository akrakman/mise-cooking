import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { BUILTIN_RECIPES } from '../data/recipes';
import { DEFAULT_PANTRY_ITEMS } from '../data/staples';
import { DEFAULT_OWNED_EQUIPMENT, getMissingEquipment } from '../data/equipment';
import {
  computePlanNutrition,
  generateWeeklyPlan,
  getDefaultServings,
  getSwapAlternatives,
} from '../utils/plannerEngine';
import { buildGroceryList, normalizeName } from '../utils/groceryEngine';
import { DEFAULT_CALCULATOR_PROFILE } from '../utils/tdeeCalculator';

const STORAGE_KEY = 'mise_cooking_state_v1';

const DEFAULT_GOALS = {
  protein: 145,
  fiber: 38,
  calories: 2050,
  carbs: 205,
  fat: 65,
  days: 5,
  householdSize: 1,
};

const DEFAULT_PREFERENCES = {
  dietary: [],
  maxPrepTime: null,
  equipment: DEFAULT_OWNED_EQUIPMENT,
  onlyOwnedEquipment: true,
};

function getVisibleRecipes(customRecipes = [], hiddenRecipeIds = []) {
  const hiddenSet = new Set(hiddenRecipeIds);
  return [...customRecipes, ...BUILTIN_RECIPES.filter((r) => !hiddenSet.has(r.id))];
}

function createInitialState() {
  const initialPlan = generateWeeklyPlan(BUILTIN_RECIPES, DEFAULT_GOALS, DEFAULT_PREFERENCES, null);
  return {
    goals: DEFAULT_GOALS,
    preferences: DEFAULT_PREFERENCES,
    calculatorProfile: DEFAULT_CALCULATOR_PROFILE,
    customRecipes: [],
    hiddenRecipeIds: [],
    favorites: ['simple-defined-dish-lemon-chicken-white-beans', 'medium-defined-dish-chicken-tikka-masala'],
    weeklyPlan: initialPlan,
    pantryItems: DEFAULT_PANTRY_ITEMS,
    tripPantryOverrides: {},
    cartChecked: {},
    customGroceryItems: [],
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    const fallback = createInitialState();
    const hiddenRecipeIds = Array.isArray(parsed.hiddenRecipeIds) ? parsed.hiddenRecipeIds : [];
    const visibleRecipes = getVisibleRecipes(parsed.customRecipes || [], hiddenRecipeIds);
    const validIds = new Set(visibleRecipes.map((r) => r.id));

    const mergedPrefs = {
      ...DEFAULT_PREFERENCES,
      ...(parsed.preferences || {}),
      equipment: Array.isArray(parsed.preferences?.equipment)
        ? parsed.preferences.equipment
        : DEFAULT_OWNED_EQUIPMENT,
    };

    const recipeLookup = new Map(visibleRecipes.map((r) => [r.id, r]));

    let weeklyPlan = parsed.weeklyPlan?.slots ? parsed.weeklyPlan : fallback.weeklyPlan;
    const repairedSlots = { ...weeklyPlan.slots };
    let needsRepair = false;
    for (const diff of ['simple', 'medium', 'difficult']) {
      const slot = repairedSlots[diff];
      const rec = slot ? recipeLookup.get(slot.recipeId) : null;
      const missingGear =
        rec && mergedPrefs.onlyOwnedEquipment
          ? getMissingEquipment(rec, mergedPrefs.equipment).length > 0
          : false;
      if (!slot || !validIds.has(slot.recipeId) || (missingGear && !slot.locked)) {
        const replacement =
          visibleRecipes.find((r) => r.difficulty === diff) || visibleRecipes[0] || BUILTIN_RECIPES[0];
        repairedSlots[diff] = {
          ...(slot || fallback.weeklyPlan.slots[diff]),
          recipeId: replacement.id,
          locked: false,
        };
        needsRepair = true;
      }
    }
    if (needsRepair) {
      weeklyPlan = { ...weeklyPlan, slots: repairedSlots };
    }

    return {
      ...fallback,
      ...parsed,
      hiddenRecipeIds,
      goals: { ...DEFAULT_GOALS, ...(parsed.goals || {}) },
      preferences: mergedPrefs,
      calculatorProfile: { ...DEFAULT_CALCULATOR_PROFILE, ...(parsed.calculatorProfile || {}) },
      favorites: (parsed.favorites || fallback.favorites).filter((id) => validIds.has(id)),
      weeklyPlan,
    };
  } catch {
    return createInitialState();
  }
}

const CookingContext = createContext(null);

export function CookingProvider({ children }) {
  const [state, setState] = useState(loadState);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const showToast = (message) => {
    setToast(message);
    window.clearTimeout(window.__miseToastTimer);
    window.__miseToastTimer = window.setTimeout(() => setToast(null), 2800);
  };

  const allRecipes = useMemo(
    () => getVisibleRecipes(state.customRecipes, state.hiddenRecipeIds),
    [state.customRecipes, state.hiddenRecipeIds]
  );

  const planNutrition = useMemo(
    () => computePlanNutrition(state.weeklyPlan, allRecipes, state.goals),
    [state.weeklyPlan, allRecipes, state.goals]
  );

  const groceryData = useMemo(
    () =>
      buildGroceryList({
        weeklyPlan: state.weeklyPlan,
        allRecipes,
        goals: state.goals,
        pantryItems: state.pantryItems,
        tripPantryOverrides: state.tripPantryOverrides,
        cartChecked: state.cartChecked,
        customGroceryItems: state.customGroceryItems,
      }),
    [
      state.weeklyPlan,
      allRecipes,
      state.goals,
      state.pantryItems,
      state.tripPantryOverrides,
      state.cartChecked,
      state.customGroceryItems,
    ]
  );

  // Actions
  const generateNewWeek = () => {
    setState((prev) => {
      const recipes = getVisibleRecipes(prev.customRecipes, prev.hiddenRecipeIds);
      const nextPlan = generateWeeklyPlan(recipes, prev.goals, prev.preferences, prev.weeklyPlan);
      return {
        ...prev,
        weeklyPlan: nextPlan,
        cartChecked: {},
        tripPantryOverrides: {},
      };
    });
    showToast('Fresh weekly trio & grocery trip generated!');
  };

  const swapSlot = (difficulty, specificRecipeId = null) => {
    setState((prev) => {
      const recipes = getVisibleRecipes(prev.customRecipes, prev.hiddenRecipeIds);
      const currentSlot = prev.weeklyPlan.slots[difficulty];
      let nextRecipeId = specificRecipeId;

      if (!nextRecipeId) {
        const alts = getSwapAlternatives(
          difficulty,
          currentSlot?.recipeId,
          recipes,
          prev.goals,
          prev.preferences
        );
        if (alts.length === 0) return prev;
        nextRecipeId = alts[0].id;
      }

      return {
        ...prev,
        weeklyPlan: {
          ...prev.weeklyPlan,
          slots: {
            ...prev.weeklyPlan.slots,
            [difficulty]: {
              ...currentSlot,
              recipeId: nextRecipeId,
              relaxedFilter: false,
            },
          },
        },
      };
    });
  };

  const assignRecipeToPlan = (recipe) => {
    const diff = recipe.difficulty || 'medium';
    setState((prev) => {
      const currentSlot = prev.weeklyPlan.slots[diff];
      return {
        ...prev,
        weeklyPlan: {
          ...prev.weeklyPlan,
          slots: {
            ...prev.weeklyPlan.slots,
            [diff]: {
              recipeId: recipe.id,
              servings: currentSlot?.servings || getDefaultServings(diff, prev.goals.days, prev.goals.householdSize),
              locked: true,
              relaxedFilter: false,
            },
          },
        },
      };
    });
    showToast(`Added "${recipe.title}" to your ${diff} slot`);
  };

  const toggleLockSlot = (difficulty) => {
    setState((prev) => ({
      ...prev,
      weeklyPlan: {
        ...prev.weeklyPlan,
        slots: {
          ...prev.weeklyPlan.slots,
          [difficulty]: {
            ...prev.weeklyPlan.slots[difficulty],
            locked: !prev.weeklyPlan.slots[difficulty]?.locked,
          },
        },
      },
    }));
  };

  const updateSlotServings = (difficulty, nextServings) => {
    const clamped = Math.max(1, Math.min(16, Number(nextServings) || 1));
    setState((prev) => ({
      ...prev,
      weeklyPlan: {
        ...prev.weeklyPlan,
        slots: {
          ...prev.weeklyPlan.slots,
          [difficulty]: {
            ...prev.weeklyPlan.slots[difficulty],
            servings: clamped,
          },
        },
      },
    }));
  };

  const updateGoals = (patch, autoScaleServings = false) => {
    setState((prev) => {
      const nextGoals = { ...prev.goals, ...patch };
      let nextPlan = prev.weeklyPlan;

      if (autoScaleServings && (patch.days !== undefined || patch.householdSize !== undefined)) {
        nextPlan = {
          ...prev.weeklyPlan,
          slots: {
            simple: {
              ...prev.weeklyPlan.slots.simple,
              servings: getDefaultServings('simple', nextGoals.days, nextGoals.householdSize),
            },
            medium: {
              ...prev.weeklyPlan.slots.medium,
              servings: getDefaultServings('medium', nextGoals.days, nextGoals.householdSize),
            },
            difficult: {
              ...prev.weeklyPlan.slots.difficult,
              servings: getDefaultServings('difficult', nextGoals.days, nextGoals.householdSize),
            },
          },
        };
      }

      return {
        ...prev,
        goals: nextGoals,
        weeklyPlan: nextPlan,
      };
    });
  };

  const updatePreferences = (patch) => {
    setState((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));
  };

  const toggleDietaryPref = (tag) => {
    setState((prev) => {
      const has = prev.preferences.dietary.includes(tag);
      const dietary = has
        ? prev.preferences.dietary.filter((t) => t !== tag)
        : [...prev.preferences.dietary, tag];
      return {
        ...prev,
        preferences: { ...prev.preferences, dietary },
      };
    });
  };

  const toggleEquipment = (equipId) => {
    setState((prev) => {
      const current = prev.preferences.equipment || DEFAULT_OWNED_EQUIPMENT;
      const has = current.includes(equipId);
      const equipment = has ? current.filter((id) => id !== equipId) : [...current, equipId];
      return {
        ...prev,
        preferences: { ...prev.preferences, equipment },
      };
    });
  };

  const toggleFavorite = (recipeId) => {
    setState((prev) => {
      const exists = prev.favorites.includes(recipeId);
      return {
        ...prev,
        favorites: exists
          ? prev.favorites.filter((id) => id !== recipeId)
          : [...prev.favorites, recipeId],
      };
    });
  };

  const addCustomRecipe = (recipeData) => {
    const newRecipe = {
      ...recipeData,
      id: `custom-${Date.now()}`,
      isCustom: true,
    };
    setState((prev) => ({
      ...prev,
      customRecipes: [newRecipe, ...prev.customRecipes],
    }));
    showToast(`Saved "${newRecipe.title}" to your catalogue`);
    return newRecipe;
  };

  const removeRecipeFromCatalogue = (recipe) => {
    if (!recipe) return;
    setState((prev) => {
      const nextCustom = recipe.isCustom
        ? prev.customRecipes.filter((r) => r.id !== recipe.id)
        : prev.customRecipes;
      const nextHidden = recipe.isCustom
        ? prev.hiddenRecipeIds || []
        : Array.from(new Set([...(prev.hiddenRecipeIds || []), recipe.id]));

      const remainingRecipes = getVisibleRecipes(nextCustom, nextHidden);
      const nextSlots = { ...prev.weeklyPlan.slots };

      // If the removed recipe was in a weekly plan slot, auto-swap to another eligible recipe
      for (const diff of ['simple', 'medium', 'difficult']) {
        if (nextSlots[diff]?.recipeId === recipe.id) {
          const alts = getSwapAlternatives(
            diff,
            recipe.id,
            remainingRecipes,
            prev.goals,
            prev.preferences
          );
          const fallbackRec = alts[0] || remainingRecipes[0] || null;
          nextSlots[diff] = {
            ...nextSlots[diff],
            recipeId: fallbackRec ? fallbackRec.id : null,
            locked: false,
          };
        }
      }

      return {
        ...prev,
        customRecipes: nextCustom,
        hiddenRecipeIds: nextHidden,
        favorites: prev.favorites.filter((id) => id !== recipe.id),
        weeklyPlan: {
          ...prev.weeklyPlan,
          slots: nextSlots,
        },
      };
    });
    showToast(`Removed "${recipe.title}" from catalogue`);
  };

  const restoreHiddenRecipes = () => {
    setState((prev) => ({
      ...prev,
      hiddenRecipeIds: [],
    }));
    showToast('Restored all removed built-in recipes');
  };

  const deleteCustomRecipe = (recipeId) => {
    const target = state.customRecipes.find((r) => r.id === recipeId);
    if (target) {
      removeRecipeFromCatalogue(target);
    }
  };

  // Grocery & Pantry actions
  const toggleCartItem = (key) => {
    setState((prev) => ({
      ...prev,
      cartChecked: {
        ...prev.cartChecked,
        [key]: !prev.cartChecked[key],
      },
    }));
  };

  const toggleTripPantry = (item) => {
    setState((prev) => ({
      ...prev,
      tripPantryOverrides: {
        ...prev.tripPantryOverrides,
        [item.key]: !item.inPantry,
      },
    }));
  };

  const clearCartChecks = () => {
    setState((prev) => ({ ...prev, cartChecked: {} }));
    showToast('Cleared cart checkmarks');
  };

  const addCustomGroceryItem = ({ name, qtyText, aisle, cost }) => {
    if (!name || !name.trim()) return;
    setState((prev) => ({
      ...prev,
      customGroceryItems: [
        ...prev.customGroceryItems,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: name.trim(),
          qtyText: qtyText?.trim() || '1',
          aisle: aisle || 'Grains, Beans & Canned',
          cost: Number(cost) || 0,
        },
      ],
    }));
    showToast(`Added "${name.trim()}" to grocery list`);
  };

  const removeCustomGroceryItem = (customId) => {
    setState((prev) => ({
      ...prev,
      customGroceryItems: prev.customGroceryItems.filter((i) => i.id !== customId),
    }));
  };

  const addAlwaysInPantry = (name) => {
    const norm = normalizeName(name);
    if (!norm) return;
    setState((prev) => {
      if (prev.pantryItems.includes(norm)) return prev;
      return { ...prev, pantryItems: [...prev.pantryItems, norm].sort() };
    });
  };

  const removeAlwaysInPantry = (name) => {
    const norm = normalizeName(name);
    setState((prev) => ({
      ...prev,
      pantryItems: prev.pantryItems.filter((p) => p !== norm),
    }));
  };

  const updateCalculatorProfile = (patch) => {
    setState((prev) => ({
      ...prev,
      calculatorProfile: {
        ...DEFAULT_CALCULATOR_PROFILE,
        ...(prev.calculatorProfile || {}),
        ...patch,
      },
    }));
  };

  const applyCalculatedTargets = (targets, regenerateWeek = false) => {
    setState((prev) => {
      const nextGoals = {
        ...prev.goals,
        protein: targets.protein,
        fiber: targets.fiber,
        calories: targets.calories,
        carbs: targets.carbs,
        fat: targets.fat,
      };
      if (!regenerateWeek) {
        return { ...prev, goals: nextGoals };
      }
      const recipes = getVisibleRecipes(prev.customRecipes, prev.hiddenRecipeIds);
      const nextPlan = generateWeeklyPlan(recipes, nextGoals, prev.preferences, prev.weeklyPlan);
      return {
        ...prev,
        goals: nextGoals,
        weeklyPlan: nextPlan,
        cartChecked: {},
        tripPantryOverrides: {},
      };
    });
    showToast(
      regenerateWeek
        ? `Targets applied (${targets.protein}g P, ${targets.fiber}g F) & week rebuilt!`
        : `Daily targets updated (${targets.protein}g P, ${targets.fiber}g F, ${targets.calories} kcal)`
    );
  };

  const exportStateJson = () => JSON.stringify(state, null, 2);

  const importStateJson = (jsonStr) => {
    try {
      const parsed = JSON.parse(jsonStr);
      if (!parsed || typeof parsed !== 'object' || !parsed.goals) {
        return false;
      }
      setState({ ...createInitialState(), ...parsed });
      showToast('Imported Mise backup!');
      return true;
    } catch {
      return false;
    }
  };

  const resetAll = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(createInitialState());
    showToast('Reset Mise to fresh defaults');
  };

  const value = {
    state,
    allRecipes,
    planNutrition,
    groceryData,
    toast,
    showToast,
    generateNewWeek,
    swapSlot,
    assignRecipeToPlan,
    toggleLockSlot,
    updateSlotServings,
    updateGoals,
    updatePreferences,
    toggleDietaryPref,
    toggleEquipment,
    updateCalculatorProfile,
    applyCalculatedTargets,
    toggleFavorite,
    addCustomRecipe,
    deleteCustomRecipe,
    removeRecipeFromCatalogue,
    restoreHiddenRecipes,
    toggleCartItem,
    toggleTripPantry,
    clearCartChecks,
    addCustomGroceryItem,
    removeCustomGroceryItem,
    addAlwaysInPantry,
    removeAlwaysInPantry,
    exportStateJson,
    importStateJson,
    resetAll,
  };

  return <CookingContext.Provider value={value}>{children}</CookingContext.Provider>;
}

export function useCooking() {
  const ctx = useContext(CookingContext);
  if (!ctx) throw new Error('useCooking must be used inside CookingProvider');
  return ctx;
}
