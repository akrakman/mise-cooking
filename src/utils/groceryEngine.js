import { AISLES } from '../data/recipes.js';
import { DIFFICULTIES } from './plannerEngine.js';

const VOLUME_TO_TSP = {
  tsp: 1,
  tbsp: 3,
  cup: 48,
};

const WEIGHT_IMP_TO_OZ = {
  oz: 1,
  lb: 16,
};

const WEIGHT_METRIC_TO_G = {
  g: 1,
  kg: 1000,
};

const PLURAL_MAP = {
  can: 'cans',
  clove: 'cloves',
  bunch: 'bunches',
  block: 'blocks',
  slice: 'slices',
  scoop: 'scoops',
  stalk: 'stalks',
  pint: 'pints',
  cup: 'cups',
  fillet: 'fillets',
  head: 'heads',
  bag: 'bags',
  jar: 'jars',
  package: 'packages',
  whole: '',
};

export function normalizeName(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function formatTitleCase(str) {
  return String(str || '')
    .split(' ')
    .map((word) => (word.length > 0 ? word[0].toUpperCase() + word.slice(1) : ''))
    .join(' ');
}

export function formatFraction(value) {
  if (!Number.isFinite(value) || value <= 0) return '0';

  const whole = Math.floor(value);
  const rem = value - whole;

  const fractions = [
    [0, ''],
    [0.25, '1/4'],
    [1 / 3, '1/3'],
    [0.5, '1/2'],
    [2 / 3, '2/3'],
    [0.75, '3/4'],
    [1, '1'],
  ];

  let bestFrac = fractions[0];
  let bestDist = Infinity;
  for (const frac of fractions) {
    const dist = Math.abs(rem - frac[0]);
    if (dist < bestDist) {
      bestDist = dist;
      bestFrac = frac;
    }
  }

  if (bestFrac[0] === 1) {
    return String(whole + 1);
  }
  if (bestFrac[0] === 0) {
    return whole === 0 ? value.toFixed(1).replace(/\.0$/, '') : String(whole);
  }
  return whole > 0 ? `${whole} ${bestFrac[1]}` : bestFrac[1];
}

function getUnitFamily(unit) {
  const u = normalizeName(unit);
  if (VOLUME_TO_TSP[u]) return { family: 'volume', baseQty: VOLUME_TO_TSP[u], canonical: u };
  if (WEIGHT_IMP_TO_OZ[u]) return { family: 'weight_imp', baseQty: WEIGHT_IMP_TO_OZ[u], canonical: u };
  if (WEIGHT_METRIC_TO_G[u]) return { family: 'weight_metric', baseQty: WEIGHT_METRIC_TO_G[u], canonical: u };
  return { family: `unit:${u}`, baseQty: 1, canonical: u };
}

function formatBaseQuantity(family, totalBase, fallbackUnit) {
  if (family === 'volume') {
    if (totalBase >= 12) {
      // 4 tbsp = 1/4 cup (12 tsp)
      const cups = totalBase / 48;
      return { qty: cups, unit: 'cup', display: `${formatFraction(cups)} ${cups > 1 ? 'cups' : 'cup'}` };
    }
    if (totalBase >= 3) {
      const tbsp = totalBase / 3;
      return { qty: tbsp, unit: 'tbsp', display: `${formatFraction(tbsp)} tbsp` };
    }
    return { qty: totalBase, unit: 'tsp', display: `${formatFraction(totalBase)} tsp` };
  }

  if (family === 'weight_imp') {
    if (totalBase >= 16) {
      const lbs = totalBase / 16;
      return { qty: lbs, unit: 'lb', display: `${formatFraction(lbs)} lb` };
    }
    return { qty: totalBase, unit: 'oz', display: `${formatFraction(totalBase)} oz` };
  }

  if (family === 'weight_metric') {
    if (totalBase >= 1000) {
      const kg = totalBase / 1000;
      return { qty: kg, unit: 'kg', display: `${formatFraction(kg)} kg` };
    }
    return { qty: totalBase, unit: 'g', display: `${Math.round(totalBase)} g` };
  }

  const u = fallbackUnit || '';
  const qtyText = formatFraction(totalBase);
  if (u === 'whole' || !u) {
    return { qty: totalBase, unit: u, display: qtyText };
  }
  const unitLabel = totalBase > 1.05 ? PLURAL_MAP[u] || u : u;
  return { qty: totalBase, unit: u, display: `${qtyText} ${unitLabel}`.trim() };
}

/**
 * Builds the complete, merged, aisle-grouped grocery trip from the active weekly plan.
 */
export function buildGroceryList({
  weeklyPlan,
  allRecipes,
  goals,
  pantryItems = [],
  tripPantryOverrides = {},
  cartChecked = {},
  customGroceryItems = [],
}) {
  const recipeMap = new Map(allRecipes.map((r) => [r.id, r]));
  const pantrySet = new Set(pantryItems.map(normalizeName));

  const merged = new Map();

  const addIngredient = (ing, scale, sourceLabel, sourceKind) => {
    if (!ing || !ing.name || scale <= 0) return;
    const normName = normalizeName(ing.name);
    const { family, baseQty, canonical } = getUnitFamily(ing.unit);
    const key = `${normName}__${family}`;

    const scaledQty = (Number(ing.qty) || 0) * scale;
    const scaledBase = scaledQty * baseQty;
    const scaledCost = (Number(ing.cost) || 0) * scale;

    if (!merged.has(key)) {
      merged.set(key, {
        key,
        name: normName,
        displayName: formatTitleCase(normName),
        aisle: ing.aisle || 'Grains, Beans & Canned',
        family,
        fallbackUnit: canonical,
        totalBase: 0,
        estimatedCost: 0,
        usedIn: [],
        isCustom: false,
      });
    }

    const entry = merged.get(key);
    entry.totalBase += scaledBase;
    entry.estimatedCost += scaledCost;

    const existingSource = entry.usedIn.find((u) => u.label === sourceLabel);
    if (!existingSource) {
      entry.usedIn.push({ label: sourceLabel, kind: sourceKind });
    }
  };

  // 1. Add ingredients from the 3 weekly recipes
  for (const diff of DIFFICULTIES) {
    const slot = weeklyPlan?.slots?.[diff];
    if (!slot || !slot.recipeId) continue;
    const recipe = recipeMap.get(slot.recipeId);
    if (!recipe) continue;

    const servings = Math.max(0, Number(slot.servings) || 0);
    if (servings <= 0) continue;
    const scale = servings / Math.max(1, recipe.defaultServings || 4);

    for (const ing of recipe.ingredients || []) {
      addIngredient(ing, scale, recipe.title, diff);
    }
  }

  // 2. Finalize merged items with pantry & cart status
  const items = Array.from(merged.values()).map((entry) => {
    const formatted = formatBaseQuantity(entry.family, entry.totalBase, entry.fallbackUnit);
    const defaultInPantry = pantrySet.has(entry.name);
    const hasOverride = Object.prototype.hasOwnProperty.call(tripPantryOverrides, entry.key);
    const inPantry = hasOverride ? Boolean(tripPantryOverrides[entry.key]) : defaultInPantry;
    const inCart = Boolean(cartChecked[entry.key]);

    return {
      ...entry,
      qtyDisplay: formatted.display,
      estimatedCost: Number(entry.estimatedCost.toFixed(2)),
      defaultInPantry,
      inPantry,
      inCart,
    };
  });

  // 4. Append user-added custom grocery items
  for (const custom of customGroceryItems) {
    const key = `custom__${custom.id}`;
    items.push({
      key,
      customId: custom.id,
      name: normalizeName(custom.name),
      displayName: formatTitleCase(custom.name),
      aisle: custom.aisle || 'Grains, Beans & Canned',
      qtyDisplay: custom.qtyText || '1',
      estimatedCost: Number(custom.cost || 0),
      usedIn: [{ label: 'Added manually', kind: 'custom' }],
      defaultInPantry: false,
      inPantry: Boolean(tripPantryOverrides[key]),
      inCart: Boolean(cartChecked[key]),
      isCustom: true,
    });
  }

  // Sort items alphabetically within each aisle
  items.sort((a, b) => a.displayName.localeCompare(b.displayName));

  // Group by canonical aisle order
  const aisleGroups = AISLES.map((aisle) => ({
    aisle,
    items: items.filter((i) => i.aisle === aisle),
  })).filter((g) => g.items.length > 0);

  // Any unexpected aisle names go at the end
  const knownAisles = new Set(AISLES);
  const otherItems = items.filter((i) => !knownAisles.has(i.aisle));
  if (otherItems.length > 0) {
    aisleGroups.push({ aisle: 'Other', items: otherItems });
  }

  const toBuyItems = items.filter((i) => !i.inPantry);
  const inPantryItems = items.filter((i) => i.inPantry);
  const checkedToBuy = toBuyItems.filter((i) => i.inCart);

  const estimatedTripCost = Number(
    toBuyItems.reduce((sum, i) => sum + (i.estimatedCost || 0), 0).toFixed(2)
  );
  const pantrySavings = Number(
    inPantryItems.reduce((sum, i) => sum + (i.estimatedCost || 0), 0).toFixed(2)
  );

  return {
    items,
    aisleGroups,
    stats: {
      totalItems: items.length,
      toBuyCount: toBuyItems.length,
      inCartCount: checkedToBuy.length,
      remainingCount: Math.max(0, toBuyItems.length - checkedToBuy.length),
      inPantryCount: inPantryItems.length,
      estimatedTripCost,
      pantrySavings,
      progressPct:
        toBuyItems.length > 0 ? Math.round((checkedToBuy.length / toBuyItems.length) * 100) : 100,
    },
  };
}

/**
 * Formats the grocery trip as a clean copyable text checklist.
 */
export function formatGroceryChecklistText(groceryData, weeklyPlan, allRecipes) {
  const recipeMap = new Map(allRecipes.map((r) => [r.id, r]));
  const titles = DIFFICULTIES.map((d) => recipeMap.get(weeklyPlan?.slots?.[d]?.recipeId)?.title).filter(Boolean);

  const lines = [
    'MISE WEEKLY GROCERY TRIP',
    `Menu: ${titles.join(' • ')}`,
    `Est. Trip Total: $${groceryData.stats.estimatedTripCost.toFixed(2)} (${groceryData.stats.toBuyCount} items to buy)`,
    '',
  ];

  for (const group of groceryData.aisleGroups) {
    const buyItems = group.items.filter((i) => !i.inPantry);
    if (buyItems.length === 0) continue;
    lines.push(`=== ${group.aisle.toUpperCase()} ===`);
    for (const item of buyItems) {
      const box = item.inCart ? '[x]' : '[ ]';
      lines.push(`${box} ${item.qtyDisplay} ${item.displayName}`);
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}
