const UNICODE_FRACTIONS = {
  '¼': '1/4',
  '½': '1/2',
  '¾': '3/4',
  '⅓': '1/3',
  '⅔': '2/3',
  '⅛': '1/8',
  '⅜': '3/8',
  '⅝': '5/8',
  '⅞': '7/8',
};

const UNIT_ALIASES = {
  lb: 'lb',
  lbs: 'lb',
  pound: 'lb',
  pounds: 'lb',
  oz: 'oz',
  ounce: 'oz',
  ounces: 'oz',
  cup: 'cup',
  cups: 'cup',
  c: 'cup',
  tbsp: 'tbsp',
  tbs: 'tbsp',
  tablespoon: 'tbsp',
  tablespoons: 'tbsp',
  tsp: 'tsp',
  teaspoon: 'tsp',
  teaspoons: 'tsp',
  can: 'can',
  cans: 'can',
  clove: 'clove',
  cloves: 'clove',
  bunch: 'bunch',
  bunches: 'bunch',
  block: 'block',
  blocks: 'block',
  slice: 'slice',
  slices: 'slice',
  stalk: 'stalk',
  stalks: 'stalk',
  pint: 'pint',
  pints: 'pint',
  g: 'g',
  gram: 'g',
  grams: 'g',
  kg: 'kg',
  kilogram: 'kg',
  kilograms: 'kg',
  fillet: 'whole',
  fillets: 'whole',
  head: 'whole',
  heads: 'whole',
  sprig: 'bunch',
  sprigs: 'bunch',
  package: 'package',
  packages: 'package',
  bag: 'bag',
  bags: 'bag',
  jar: 'jar',
  jars: 'jar',
};

const DISALLOWED_PATTERN =
  /\b(pork|bacon|ham|pancetta|prosciutto|sausage|chorizo|salami|pepperoni|lard|shrimp|prawn|prawns|lobster|crab|clam|clams|mussel|mussels|oyster|oysters|scallop|scallops|calamari|squid|octopus|crawfish|crayfish)\b/i;

export function hasDisallowedMeat(text = '') {
  return DISALLOWED_PATTERN.test(String(text));
}

function parseQtyToken(token) {
  if (!token) return 1;
  const cleaned = token
    .replace(/[¼½¾⅓⅔⅛⅜⅝⅞]/g, (m) => ` ${UNICODE_FRACTIONS[m]} `)
    .trim();

  // Range like "2-3" -> average
  if (/^\d+(\.\d+)?\s*[-–to]+\s*\d+(\.\d+)?$/i.test(cleaned)) {
    const parts = cleaned.split(/[-–]|to/i).map((n) => parseFloat(n.trim()));
    if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      return Number(((parts[0] + parts[1]) / 2).toFixed(2));
    }
  }

  // Mixed number "1 1/2"
  const mixed = cleaned.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) {
    return Number((parseInt(mixed[1], 10) + parseInt(mixed[2], 10) / parseInt(mixed[3], 10)).toFixed(2));
  }

  // Fraction "1/2"
  const frac = cleaned.match(/^(\d+)\/(\d+)$/);
  if (frac) {
    return Number((parseInt(frac[1], 10) / parseInt(frac[2], 10)).toFixed(2));
  }

  const num = parseFloat(cleaned);
  return Number.isFinite(num) && num > 0 ? Number(num.toFixed(2)) : 1;
}

export function classifyAisle(name = '') {
  const n = name.toLowerCase();
  if (
    /\b(chicken|turkey|beef|lamb|steak|chuck|salmon|cod|tuna|halibut|tilapia|trout|fish|brisket|flanken|meat)\b/.test(
      n
    )
  ) {
    return 'Meat & Seafood';
  }
  if (/\b(milk|yogurt|skyr|cheese|cottage|mozzarella|parmesan|feta|ricotta|egg|eggs|butter|tofu|tempeh|hummus)\b/.test(n)) {
    return 'Dairy & Eggs';
  }
  if (/\b(frozen|edamame|tortilla|bread|pita|naan|breadcrumb|bun|roll)\b/.test(n)) {
    return 'Frozen & Bakery';
  }
  if (
    /\b(oil|vinegar|soy sauce|tamari|salt|pepper|cumin|paprika|oregano|thyme|cinnamon|turmeric|garam masala|chili powder|curry|honey|maple|mustard|tahini|gochujang|harissa|miso|mayo|mayonnaise|salsa|caper|sesame|cocoa|sriracha|hot sauce|sauce|paste|spice|powder|flakes|dried)\b/.test(
      n
    )
  ) {
    return 'Spices, Oils & Condiments';
  }
  if (
    /\b(bean|beans|chickpea|chickpeas|lentil|lentils|rice|quinoa|farro|barley|oat|oats|pasta|noodle|couscous|orzo|broth|stock|crushed tomato|diced tomato|tomato paste|marinara|coconut milk|olive|olives|almond|walnut|cashew|seed|apricot|flour|cornstarch)\b/.test(
      n
    )
  ) {
    return 'Grains, Beans & Canned';
  }
  return 'Produce';
}

export function parseIngredientLine(rawLine) {
  let line = String(rawLine || '')
    .replace(/^[\s•*\-–—]+/, '')
    .replace(/[¼½¾⅓⅔⅛⅜⅝⅞]/g, (m) => ` ${UNICODE_FRACTIONS[m]} `)
    .replace(/\s+/g, ' ')
    .trim();

  if (!line) return null;

  // Strip parenthetical notes like "(15 oz)" or "(drained and rinsed)"
  const hasCanNote = /\(\s*\d+(\.\d+)?\s*(oz|ounce|g)\s*\)/i.test(line);
  line = line.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();

  // Match leading quantity (e.g. "1 1/2", "3/4", "2-3", "1.5")
  let qty = 1;
  let rest = line;
  const qtyMatch = line.match(/^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?(?:\s*[-–]\s*\d+(?:\.\d+)?)?)\s+(.*)$/);
  if (qtyMatch) {
    qty = parseQtyToken(qtyMatch[1]);
    rest = qtyMatch[2].trim();
  }

  // Match optional unit
  let unit = hasCanNote ? 'can' : 'whole';
  const words = rest.split(' ');
  const firstWordClean = (words[0] || '').toLowerCase().replace(/[.,]/g, '');
  if (UNIT_ALIASES[firstWordClean]) {
    unit = UNIT_ALIASES[firstWordClean];
    rest = words.slice(1).join(' ').replace(/^of\s+/i, '').trim();
  }

  // Clean trailing prep notes after comma (", finely chopped", ", minced")
  let name = rest
    .split(',')[0]
    .replace(/\b(freshly|finely|roughly|thinly|coarsely|chopped|diced|minced|sliced|grated|peeled|drained|rinsed|halved|quartered|cubed|boneless|skinless|optional|to taste|divided)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  if (!name) {
    name = rest.toLowerCase();
  }

  const aisle = classifyAisle(name);
  const estCost = estimateIngredientCost(name, qty, unit, aisle);

  return {
    name,
    qty,
    unit,
    aisle,
    cost: estCost,
  };
}

function estimateIngredientCost(name, qty, unit, aisle) {
  const n = name.toLowerCase();
  if (aisle === 'Spices, Oils & Condiments') return Number(Math.min(2.5, Math.max(0.15, qty * 0.25)).toFixed(2));
  if (/\b(salmon|cod|halibut|steak|lamb|beef)\b/.test(n)) {
    const lbs = unit === 'lb' ? qty : unit === 'oz' ? qty / 16 : unit === 'g' ? qty / 454 : 1;
    return Number((lbs * 10.5).toFixed(2));
  }
  if (/\b(chicken|turkey)\b/.test(n)) {
    const lbs = unit === 'lb' ? qty : unit === 'oz' ? qty / 16 : unit === 'g' ? qty / 454 : 1;
    return Number((lbs * 5.0).toFixed(2));
  }
  if (unit === 'can') return Number((qty * 1.4).toFixed(2));
  if (aisle === 'Dairy & Eggs') return Number(Math.min(6, Math.max(1.0, qty * 1.5)).toFixed(2));
  return Number(Math.min(5, Math.max(0.6, qty * 0.9)).toFixed(2));
}

// Per-100g or per-standard-unit macro approximations for automatic estimation
const MACRO_RULES = [
  { match: /\b(chicken breast)\b/, unitBase: 'lb', cal: 540, p: 105, f: 0, c: 0, fat: 12 },
  { match: /\b(chicken thigh|chicken)\b/, unitBase: 'lb', cal: 720, p: 90, f: 0, c: 0, fat: 38 },
  { match: /\b(turkey)\b/, unitBase: 'lb', cal: 660, p: 96, f: 0, c: 0, fat: 28 },
  { match: /\b(beef|steak|chuck|flanken|lamb)\b/, unitBase: 'lb', cal: 860, p: 94, f: 0, c: 0, fat: 50 },
  { match: /\b(salmon)\b/, unitBase: 'lb', cal: 900, p: 92, f: 0, c: 0, fat: 56 },
  { match: /\b(cod|halibut|tilapia|white fish|tuna|fish)\b/, unitBase: 'lb', cal: 420, p: 88, f: 0, c: 0, fat: 5 },
  { match: /\b(tofu)\b/, unitBase: 'block', cal: 360, p: 40, f: 4, c: 8, fat: 20 },
  { match: /\b(tempeh)\b/, unitBase: 'oz', cal: 55, p: 5.5, f: 2, c: 2.5, fat: 3 },
  { match: /\b(egg|eggs)\b/, unitBase: 'whole', cal: 72, p: 6, f: 0, c: 0.5, fat: 5 },
  { match: /\b(cottage cheese)\b/, unitBase: 'cup', cal: 180, p: 25, f: 0, c: 8, fat: 4 },
  { match: /\b(greek yogurt|skyr|yogurt)\b/, unitBase: 'cup', cal: 145, p: 22, f: 0, c: 9, fat: 2 },
  { match: /\b(mozzarella|parmesan|feta|ricotta|cheese)\b/, unitBase: 'cup', cal: 320, p: 24, f: 0, c: 4, fat: 22 },
  { match: /\b(chickpea|black bean|cannellini|white bean|kidney bean|pinto bean|bean)\b/, unitBase: 'can', cal: 360, p: 21, f: 18, c: 60, fat: 3 },
  { match: /\b(lentil)\b/, unitBase: 'cup', cal: 340, p: 24, f: 16, c: 58, fat: 1.5 },
  { match: /\b(edamame)\b/, unitBase: 'cup', cal: 190, p: 18, f: 8, c: 15, fat: 8 },
  { match: /\b(quinoa|farro|barley|couscous|brown rice|white rice|rice|oat)\b/, unitBase: 'cup', cal: 640, p: 18, f: 10, c: 132, fat: 6 },
  { match: /\b(lentil pasta|chickpea pasta)\b/, unitBase: 'oz', cal: 100, p: 6.5, f: 3, c: 15, fat: 1 },
  { match: /\b(pasta|noodle|lasagna|spaghetti|orzo)\b/, unitBase: 'oz', cal: 100, p: 3.8, f: 2, c: 20, fat: 0.6 },
  { match: /\b(potato|sweet potato)\b/, unitBase: 'lb', cal: 350, p: 9, f: 10, c: 80, fat: 0.5 },
  { match: /\b(avocado)\b/, unitBase: 'whole', cal: 240, p: 3, f: 10, c: 12, fat: 22 },
  { match: /\b(olive oil|sesame oil|oil)\b/, unitBase: 'tbsp', cal: 120, p: 0, f: 0, c: 0, fat: 14 },
  { match: /\b(peanut butter|tahini|almond butter)\b/, unitBase: 'tbsp', cal: 95, p: 3.5, f: 1.5, c: 3, fat: 8 },
  { match: /\b(coconut milk)\b/, unitBase: 'can', cal: 300, p: 3, f: 0, c: 8, fat: 28 },
  { match: /\b(mayonnaise|mayo)\b/, unitBase: 'cup', cal: 720, p: 0, f: 0, c: 4, fat: 78 },
  { match: /\b(tomato|marinara|salsa)\b/, unitBase: 'can', cal: 140, p: 6, f: 7, c: 28, fat: 1 },
  { match: /\b(spinach|kale|broccoli|carrot|onion|pepper|cabbage|mushroom|snap pea|zucchini|cauliflower)\b/, unitBase: 'cup', cal: 35, p: 2, f: 3.2, c: 7, fat: 0.3 },
];

function scaleToRuleUnit(qty, unit, ruleUnit) {
  const u = (unit || 'whole').toLowerCase();
  if (u === ruleUnit) return qty;
  if (ruleUnit === 'lb') {
    if (u === 'oz') return qty / 16;
    if (u === 'g') return qty / 454;
    if (u === 'kg') return qty * 2.2;
    return qty * 0.5;
  }
  if (ruleUnit === 'oz') {
    if (u === 'lb') return qty * 16;
    if (u === 'g') return qty / 28.35;
    if (u === 'whole') return qty * 1.5;
    return qty * 4;
  }
  if (ruleUnit === 'cup') {
    if (u === 'tbsp') return qty / 16;
    if (u === 'oz') return qty / 8;
    if (u === 'g') return qty / 180;
    if (u === 'bunch') return qty * 3;
    if (u === 'whole') return qty * 0.8;
    return qty;
  }
  if (ruleUnit === 'tbsp') {
    if (u === 'cup') return qty * 16;
    if (u === 'tsp') return qty / 3;
    return qty;
  }
  if (ruleUnit === 'can') {
    if (u === 'cup') return qty / 1.75;
    if (u === 'oz') return qty / 15;
    return qty;
  }
  return qty;
}

export function estimateNutritionFromIngredients(ingredients = [], servings = 4) {
  const s = Math.max(1, Number(servings) || 4);
  const totals = { calories: 0, protein: 0, fiber: 0, carbs: 0, fat: 0, cost: 0 };

  for (const ing of ingredients) {
    const n = (ing.name || '').toLowerCase();
    const qty = Number(ing.qty) || 1;
    totals.cost += Number(ing.cost) || 1;

    const rule = MACRO_RULES.find((r) => r.match.test(n));
    if (rule) {
      const mult = scaleToRuleUnit(qty, ing.unit, rule.unitBase);
      totals.calories += rule.cal * mult;
      totals.protein += rule.p * mult;
      totals.fiber += rule.f * mult;
      totals.carbs += rule.c * mult;
      totals.fat += rule.fat * mult;
    } else if (ing.aisle === 'Produce') {
      totals.calories += 25 * Math.min(4, qty);
      totals.fiber += 2 * Math.min(4, qty);
      totals.carbs += 5 * Math.min(4, qty);
    }
  }

  return {
    nutrition: {
      calories: Math.max(180, Math.round(totals.calories / s)),
      protein: Math.max(8, Math.round(totals.protein / s)),
      fiber: Math.max(2, Math.round(totals.fiber / s)),
      carbs: Math.max(10, Math.round(totals.carbs / s)),
      fat: Math.max(4, Math.round(totals.fat / s)),
    },
    costPerServing: Number(Math.max(1.5, totals.cost / s).toFixed(2)),
  };
}

export function detectEquipmentFromText(stepsText = '') {
  const t = stepsText.toLowerCase();
  const found = new Set();
  if (/\b(dutch oven)\b/.test(t)) found.add('dutch-oven');
  if (/\b(cast[- ]iron)\b/.test(t)) found.add('cast-iron');
  if (/\b(slow cooker|crockpot|instant pot)\b/.test(t)) found.add('slow-cooker');
  if (/\b(air fryer)\b/.test(t)) found.add('air-fryer');
  if (/\b(immersion blender|hand blender)\b/.test(t)) found.add('immersion-blender');
  else if (/\b(blender|food processor|puree)\b/.test(t)) found.add('stand-blender');
  if (/\b(oven|roast|bake|broil|sheet pan|baking dish)\b/.test(t)) found.add('oven');
  if (/\b(skillet|frying pan|saute|sauté|sear|stir[- ]fry)\b/.test(t)) found.add('nonstick-skillet');
  if (/\b(pot|saucepan|boil|simmer|soup|stew|chili)\b/.test(t)) found.add('large-pot');
  if (found.size === 0) found.add('nonstick-skillet');
  return Array.from(found);
}

export function detectDietaryTags(ingredients = [], nutrition = {}) {
  const allText = ingredients.map((i) => i.name).join(' ').toLowerCase();
  const hasMeatOrFish = /\b(chicken|turkey|beef|steak|lamb|salmon|cod|tuna|fish|broth)\b/.test(
    allText.replace(/vegetable broth/g, '')
  );
  const hasDairy = /\b(milk|yogurt|skyr|cheese|cottage|mozzarella|parmesan|feta|ricotta|butter|cream)\b/.test(
    allText.replace(/coconut milk|soy milk|oat milk|almond milk/g, '')
  );
  const hasEgg = /\b(egg|eggs|mayo|mayonnaise)\b/.test(allText);
  const hasGluten = /\b(wheat|flour|bread|pasta|noodle|lasagna|farro|barley|couscous|orzo|soy sauce)\b/.test(
    allText.replace(/lentil pasta|chickpea pasta|rice noodle|gluten[- ]free/g, '')
  );
  const hasNuts = /\b(almond|walnut|cashew|peanut|pecan|pistachio|pine nut|hazelnut)\b/.test(allText);

  const tags = [];
  if (!hasMeatOrFish) tags.push('vegetarian');
  if (!hasMeatOrFish && !hasDairy && !hasEgg && !/\bhoney\b/.test(allText)) tags.push('vegan');
  if (!hasDairy) tags.push('dairy-free');
  if (!hasGluten) tags.push('gluten-free');
  if (!hasNuts) tags.push('nut-free');
  if ((nutrition.protein || 0) >= 28) tags.push('high-protein');
  if ((nutrition.fiber || 0) >= 9) tags.push('high-fiber');
  return tags;
}

export function inferDifficulty(prepTime = 10, cookTime = 20, stepCount = 4) {
  const total = (Number(prepTime) || 0) + (Number(cookTime) || 0);
  if (total <= 28 && stepCount <= 5) return 'simple';
  if (total <= 50) return 'medium';
  return 'difficult';
}

export function parseRawRecipeText({
  title,
  ingredientsText,
  stepsText,
  servings = 4,
  prepTime = 12,
  cookTime = 25,
  cuisine = 'Web Import',
  sourceName = 'Imported Recipe',
  sourceUrl = null,
  providedNutrition = null,
}) {
  const parsedIngredients = String(ingredientsText || '')
    .split('\n')
    .map(parseIngredientLine)
    .filter(Boolean);

  const parsedSteps = String(stepsText || '')
    .split(/\n+/)
    .map((s) => s.replace(/^\s*(step\s*)?\d+[.):\-]\s*/i, '').trim())
    .filter((s) => s.length > 2)
    .map((text) => {
      const m = text.match(/\b(\d{1,2})\s*(?:to\s*\d{1,2}\s*)?(?:min|mins|minute|minutes)\b/i);
      const timerMinutes = m ? parseInt(m[1], 10) : undefined;
      return timerMinutes && timerMinutes >= 2 && timerMinutes <= 90
        ? { text, timerMinutes }
        : { text };
    });

  const est = estimateNutritionFromIngredients(parsedIngredients, servings);
  const nutrition = {
    calories: providedNutrition?.calories || est.nutrition.calories,
    protein: providedNutrition?.protein || est.nutrition.protein,
    fiber: providedNutrition?.fiber || est.nutrition.fiber,
    carbs: providedNutrition?.carbs || est.nutrition.carbs,
    fat: providedNutrition?.fat || est.nutrition.fat,
  };

  const equipment = detectEquipmentFromText(stepsText);
  const dietary = detectDietaryTags(parsedIngredients, nutrition);
  const difficulty = inferDifficulty(prepTime, cookTime, parsedSteps.length);

  return {
    title: (title || 'Imported Recipe').trim(),
    difficulty,
    equipment,
    cuisine: cuisine || 'Home Style',
    source: {
      name: sourceName || (sourceUrl ? new URL(sourceUrl).hostname.replace(/^www\./, '') : 'Imported Recipe'),
      url: sourceUrl || null,
      kind: sourceUrl ? 'web' : 'imported',
    },
    prepTime: Math.max(0, Number(prepTime) || 10),
    cookTime: Math.max(0, Number(cookTime) || 20),
    defaultServings: Math.max(1, Number(servings) || 4),
    costPerServing: est.costPerServing,
    accent: difficulty === 'simple' ? '#2F6B4F' : difficulty === 'medium' ? '#C85A32' : '#7D3C2C',
    description:
      parsedSteps[0]?.text?.slice(0, 140) ||
      `Imported recipe from ${sourceName || 'your collection'}.`,
    dietary,
    nutrition,
    ingredients: parsedIngredients,
    steps: parsedSteps.length > 0 ? parsedSteps : [{ text: 'Follow the original recipe instructions.' }],
    prepTip: sourceUrl ? `Imported from ${sourceName || 'the web'}.` : 'Imported into your Mise catalogue.',
  };
}

/**
 * Searches real online recipe APIs (TheMealDB + Forkify) directly from the browser.
 * Automatically excludes pork, shellfish, and sausage dishes.
 */
export async function searchOnlineRecipes(query) {
  const q = String(query || '').trim();
  if (!q) return [];

  const [mealDbRes, forkifyRes] = await Promise.allSettled([
    fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(q)}`).then((r) =>
      r.ok ? r.json() : null
    ),
    fetch(`https://forkify-api.jonas.io/api/v2/recipes?search=${encodeURIComponent(q)}`).then((r) =>
      r.ok ? r.json() : null
    ),
  ]);

  const results = [];
  const seenTitles = new Set();

  // 1. Parse TheMealDB results (full ingredients + full instructions included!)
  if (mealDbRes.status === 'fulfilled' && Array.isArray(mealDbRes.value?.meals)) {
    for (const m of mealDbRes.value.meals) {
      const ingLines = [];
      for (let i = 1; i <= 20; i++) {
        const ing = (m[`strIngredient${i}`] || '').trim();
        const meas = (m[`strMeasure${i}`] || '').trim();
        if (ing) ingLines.push(`${meas} ${ing}`.trim());
      }
      const checkText = `${m.strMeal} ${m.strCategory || ''} ${ingLines.join(' ')}`;
      if (hasDisallowedMeat(checkText)) continue;

      const normTitle = m.strMeal.toLowerCase().trim();
      if (seenTitles.has(normTitle)) continue;
      seenTitles.add(normTitle);

      results.push({
        provider: 'themealdb',
        id: `mealdb-${m.idMeal}`,
        title: m.strMeal,
        publisher: m.strSource ? safeHostname(m.strSource) : 'TheMealDB',
        sourceUrl: m.strSource || `https://www.themealdb.com/meal/${m.idMeal}`,
        cuisine: m.strArea || m.strCategory || 'International',
        image: m.strMealThumb || null,
        rawMeal: m,
        rawIngredients: ingLines,
        rawInstructions: m.strInstructions || '',
      });
    }
  }

  // 2. Parse Forkify results (real food blog recipes)
  if (forkifyRes.status === 'fulfilled' && Array.isArray(forkifyRes.value?.data?.recipes)) {
    for (const r of forkifyRes.value.data.recipes.slice(0, 18)) {
      if (hasDisallowedMeat(r.title)) continue;
      const normTitle = (r.title || '').toLowerCase().trim();
      if (!normTitle || seenTitles.has(normTitle)) continue;
      seenTitles.add(normTitle);

      results.push({
        provider: 'forkify',
        id: `forkify-${r.id}`,
        forkifyId: r.id,
        title: r.title,
        publisher: r.publisher || 'Web Recipe',
        sourceUrl: null,
        cuisine: 'Web Recipe',
        image: r.image_url || null,
      });
    }
  }

  return results.slice(0, 20);
}

function safeHostname(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'Web Recipe';
  }
}

/**
 * Fetches full recipe details from a search result (TheMealDB or Forkify + optional URL JSON-LD scrape).
 */
export async function hydrateSearchResult(result) {
  if (result.provider === 'themealdb') {
    const stepsText = String(result.rawInstructions || '')
      .replace(/\r\n/g, '\n')
      .split(/\n+|(?<=\.)\s+(?=[A-Z])/)
      .map((s) => s.trim())
      .filter((s) => s.length > 6)
      .join('\n');

    return {
      title: result.title,
      cuisine: result.cuisine,
      sourceName: result.publisher,
      sourceUrl: result.sourceUrl,
      servings: 4,
      prepTime: 15,
      cookTime: 30,
      ingredientsText: (result.rawIngredients || []).join('\n'),
      stepsText,
      providedNutrition: null,
    };
  }

  if (result.provider === 'forkify') {
    const res = await fetch(`https://forkify-api.jonas.io/api/v2/recipes/${result.forkifyId}`);
    if (!res.ok) throw new Error('Could not load recipe details');
    const json = await res.json();
    const rec = json?.data?.recipe;
    if (!rec) throw new Error('Recipe details unavailable');

    const ingredientsText = (rec.ingredients || [])
      .map((i) => [i.quantity || '', i.unit || '', i.description || ''].filter(Boolean).join(' '))
      .join('\n');

    let stepsText = '';
    let providedNutrition = null;
    let prepTime = 15;
    let cookTime = Math.max(15, Number(rec.cooking_time) || 30);

    // Attempt to pull full instructions & nutrition from the original webpage via our Vite proxy
    if (rec.source_url) {
      try {
        const scraped = await fetchRecipeFromUrl(rec.source_url);
        if (scraped?.stepsText) stepsText = scraped.stepsText;
        if (scraped?.providedNutrition) providedNutrition = scraped.providedNutrition;
        if (scraped?.prepTime) prepTime = scraped.prepTime;
        if (scraped?.cookTime) cookTime = scraped.cookTime;
      } catch {
        // Fallback cleanly if external site blocks scraping
      }
    }

    if (!stepsText) {
      stepsText = `Follow the full cooking directions at ${rec.publisher || 'the original recipe link'} (${rec.source_url || 'view source link'}).`;
    }

    return {
      title: rec.title,
      cuisine: 'Web Recipe',
      sourceName: rec.publisher || safeHostname(rec.source_url),
      sourceUrl: rec.source_url || null,
      servings: rec.servings || 4,
      prepTime,
      cookTime,
      ingredientsText,
      stepsText,
      providedNutrition,
    };
  }

  throw new Error('Unsupported recipe provider');
}

/**
 * Fetches structured schema.org/Recipe data from any recipe URL via our local Vite middleware.
 */
export async function fetchRecipeFromUrl(url) {
  const res = await fetch(`/api/fetch-recipe?url=${encodeURIComponent(url)}`);
  const data = await res.json();
  if (!res.ok || data.error) {
    throw new Error(data.error || 'Could not import recipe from that URL');
  }
  return data;
}
