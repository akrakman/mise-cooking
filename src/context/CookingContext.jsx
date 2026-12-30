import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_PANTRY_ITEMS } from '../data/staples';
import { DEFAULT_OWNED_EQUIPMENT, getMissingEquipment } from '../data/equipment';
import {
  computePlanNutrition,
  generateWeeklyPlan,
  getDefaultServings,
  getSwapAlternatives,
} from '../utils/plannerEngine';
import { buildGroceryList, normalizeName } from '../utils/groceryEngine';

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

const EMPTY_PLAN = {
  generatedAt: new Date().toISOString(),
  slots: {
    simple: { recipeId: null, servings: 4, locked: false, relaxedFilter: false },
    medium: { recipeId: null, servings: 4, locked: false, relaxedFilter: false },
    difficult: { recipeId: null, servings: 4, locked: false, relaxedFilter: false },
  },
};

function getVisibleRecipes(builtinRecipes = [], customRecipes = [], hiddenRecipeIds = []) {
  const hiddenSet = new Set(hiddenRecipeIds);
  return [...customRecipes, ...builtinRecipes.filter((r) => !hiddenSet.has(r.id))];
}

function createBaseState() {
  return {
    goals: DEFAULT_GOALS,
    preferences: DEFAULT_PREFERENCES,
    customRecipes: [],
    hiddenRecipeIds: [],
    favorites: ['simple-defined-dish-lemon-chicken-white-beans', 'medium-defined-dish-chicken-tikka-masala'],
    weeklyPlan: EMPTY_PLAN,
    pantryItems: DEFAULT_PANTRY_ITEMS,
    tripPantryOverrides: {},
    cartChecked: {},
    customGroceryItems: [],
  };
}

function loadRawState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createBaseState();
    const parsed = JSON.parse(raw);
    const base = createBaseState();
    return {
      ...base,
      ...parsed,
      hiddenRecipeIds: Array.isArray(parsed.hiddenRecipeIds) ? parsed.hiddenRecipeIds : [],
      customRecipes: Array.isArray(parsed.customRecipes) ? parsed.customRecipes : [],
      goals: { ...DEFAULT_GOALS, ...(parsed.goals || {}) },
      preferences: {
        ...DEFAULT_PREFERENCES,
        ...(parsed.preferences || {}),
        equipment: Array.isArray(parsed.preferences?.equipment)
          ? parsed.preferences.equipment
          : DEFAULT_OWNED_EQUIPMENT,
      },
      weeklyPlan: parsed.weeklyPlan?.slots ? parsed.weeklyPlan : EMPTY_PLAN,
    };
  } catch {
    return createBaseState();
  }
}

function repairStateWithRecipes(prev, builtinRecipes) {
  const visibleRecipes = getVisibleRecipes(builtinRecipes, prev.customRecipes, prev.hiddenRecipeIds);
  if (visibleRecipes.length === 0) return prev;

  const validIds = new Set(visibleRecipes.map((r) => r.id));
  const recipeLookup = new Map(visibleRecipes.map((r) => [r.id, r]));

  const hasAnyValidSlot = ['simple', 'medium', 'difficult'].some(
    (d) => prev.weeklyPlan?.slots?.[d]?.recipeId && validIds.has(prev.weeklyPlan.slots[d].recipeId)
  );

  if (!hasAnyValidSlot) {
    return {
      ...prev,
      favorites: (prev.favorites || []).filter((id) => validIds.has(id)),
      weeklyPlan: generateWeeklyPlan(visibleRecipes, prev.goals, prev.preferences, null),
    };
  }

  const repairedSlots = { ...prev.weeklyPlan.slots };
  let needsRepair = false;

  for (const diff of ['simple', 'medium', 'difficult']) {
    const slot = repairedSlots[diff];
    const rec = slot ? recipeLookup.get(slot.recipeId) : null;
    const missingGear =
      rec && prev.preferences.onlyOwnedEquipment
        ? getMissingEquipment(rec, prev.preferences.equipment).length > 0
        : false;

    if (!slot || !validIds.has(slot.recipeId) || (missingGear && !slot.locked)) {
      const replacement =
        visibleRecipes.find((r) => r.difficulty === diff) || visibleRecipes[0];
      repairedSlots[diff] = {
        ...(slot || EMPTY_PLAN.slots[diff]),
        recipeId: replacement.id,
        locked: false,
      };
      needsRepair = true;
    }
  }

  return {
    ...prev,
    favorites: (prev.favorites || []).filter((id) => validIds.has(id)),
    weeklyPlan: needsRepair ? { ...prev.weeklyPlan, slots: repairedSlots } : prev.weeklyPlan,
  };
}

const CookingContext = createContext(null);

export function CookingProvider({ children }) {
  const [builtinRecipes, setBuiltinRecipes] = useState([]);
  const [recipesLoading, setRecipesLoading] = useState(true);
  const [state, setState] = useState(loadRawState);
  const [toast, setToast] = useState(null);
  const hydratedRef = useRef(false);

  // Load built-in recipes lazily from static public/recipes.json
  useEffect(() => {
    let active = true;
    fetch('/recipes.json')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : [];
        setBuiltinRecipes(list);
        setState((prev) => repairStateWithRecipes(prev, list));
        hydratedRef.current = true;
        setRecipesLoading(false);
      })
      .catch(() => {
        if (!active) return;
        hydratedRef.current = true;
        setRecipesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Only persist after initial recipes hydration so we never clobber saved state
  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const showToast = (message) => {
    setToast(message);
    window.clearTimeout(window.__miseToastTimer);
    window.__miseToastTimer = window.setTimeout(() => setToast(null), 2600);
  };

  const allRecipes = useMemo(
    () => getVisibleRecipes(builtinRecipes, state.customRecipes, state.hiddenRecipeIds),
    [builtinRecipes, state.customRecipes, state.hiddenRecipeIds]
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

  const generateNewWeek = () => {
    setState((prev) => {
      const recipes = getVisibleRecipes(builtinRecipes, prev.customRecipes, prev.hiddenRecipeIds);
      const nextPlan = generateWeeklyPlan(recipes, prev.goals, prev.preferences, prev.weeklyPlan);
      return {
        ...prev,
        weeklyPlan: nextPlan,
        cartChecked: {},
        tripPantryOverrides: {},
      };
    });
    showToast('Fresh weekly trio & grocery list generated!');
  };

  const swapSlot = (difficulty, specificRecipeId = null) => {
    setState((prev) => {
      const recipes = getVisibleRecipes(builtinRecipes, prev.customRecipes, prev.hiddenRecipeIds);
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
              servings:
                currentSlot?.servings ||
                getDefaultServings(diff, prev.goals.days, prev.goals.householdSize),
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

      return { ...prev, goals: nextGoals, weeklyPlan: nextPlan };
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
      return { ...prev, preferences: { ...prev.preferences, dietary } };
    });
  };

  const toggleEquipment = (equipId) => {
    setState((prev) => {
      const current = prev.preferences.equipment || DEFAULT_OWNED_EQUIPMENT;
      const has = current.includes(equipId);
      const equipment = has ? current.filter((id) => id !== equipId) : [...current, equipId];
      return { ...prev, preferences: { ...prev.preferences, equipment } };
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
    showToast(`Saved "${newRecipe.title}" to your recipes`);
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

      const remainingRecipes = getVisibleRecipes(builtinRecipes, nextCustom, nextHidden);
      const nextSlots = { ...prev.weeklyPlan.slots };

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
        weeklyPlan: { ...prev.weeklyPlan, slots: nextSlots },
      };
    });
    showToast(`Removed "${recipe.title}"`);
  };

  const restoreHiddenRecipes = () => {
    setState((prev) => ({ ...prev, hiddenRecipeIds: [] }));
    showToast('Restored removed recipes');
  };

  const deleteCustomRecipe = (recipeId) => {
    const target = state.customRecipes.find((r) => r.id === recipeId);
    if (target) removeRecipeFromCatalogue(target);
  };

  const toggleCartItem = (key) => {
    setState((prev) => ({
      ...prev,
      cartChecked: { ...prev.cartChecked, [key]: !prev.cartChecked[key] },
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

  const exportStateJson = () => JSON.stringify(state, null, 2);

  const importStateJson = (jsonStr) => {
    try {
      const parsed = JSON.parse(jsonStr);
      if (!parsed || typeof parsed !== 'object' || !parsed.goals) return false;
      setState(repairStateWithRecipes({ ...createBaseState(), ...parsed }, builtinRecipes));
      showToast('Imported Mise backup!');
      return true;
    } catch {
      return false;
    }
  };

  const resetAll = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(repairStateWithRecipes(createBaseState(), builtinRecipes));
    showToast('Reset Mise to fresh defaults');
  };

  const value = {
    state,
    allRecipes,
    recipesLoading,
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
