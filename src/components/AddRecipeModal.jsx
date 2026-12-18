import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ExternalLink,
  FileText,
  Globe,
  Link2,
  Loader2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useCooking } from '../context/CookingContext';
import { DIETARY_OPTIONS } from '../data/recipes';
import { KITCHEN_EQUIPMENT } from '../data/equipment';
import {
  fetchRecipeFromUrl,
  hydrateSearchResult,
  parseRawRecipeText,
  searchOnlineRecipes,
} from '../utils/recipeParser';

const QUICK_SEARCHES = [
  'chicken tikka',
  'salmon',
  'lentil',
  'chickpea',
  'shakshuka',
  'tofu',
  'cod',
  'curry',
];

export default function AddRecipeModal({ initialTab = 'search', onClose }) {
  const { addCustomRecipe, assignRecipeToPlan } = useCooking();

  const [tab, setTab] = useState(initialTab); // 'search' | 'import'

  // Online search state
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [hydratingId, setHydratingId] = useState(null);

  // Import / Review state
  const [recipeUrl, setRecipeUrl] = useState('');
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [importError, setImportError] = useState('');

  const [title, setTitle] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [cuisine, setCuisine] = useState('Web Recipe');
  const [servings, setServings] = useState(4);
  const [prepTime, setPrepTime] = useState(12);
  const [cookTime, setCookTime] = useState(25);
  const [ingredientsText, setIngredientsText] = useState('');
  const [stepsText, setStepsText] = useState('');

  // Optional user overrides on parsed metadata
  const [difficultyOverride, setDifficultyOverride] = useState(null);
  const [equipmentOverride, setEquipmentOverride] = useState(null);
  const [dietaryOverride, setDietaryOverride] = useState(null);
  const [nutritionOverride, setNutritionOverride] = useState({});
  const [addToPlan, setAddToPlan] = useState(false);

  const parsedPreview = useMemo(() => {
    if (!ingredientsText.trim() && !stepsText.trim()) return null;
    return parseRawRecipeText({
      title: title || 'Imported Recipe',
      ingredientsText,
      stepsText,
      servings,
      prepTime,
      cookTime,
      cuisine,
      sourceName: sourceName || (sourceUrl ? undefined : 'Imported Recipe'),
      sourceUrl: sourceUrl || null,
      providedNutrition: nutritionOverride,
    });
  }, [
    title,
    ingredientsText,
    stepsText,
    servings,
    prepTime,
    cookTime,
    cuisine,
    sourceName,
    sourceUrl,
    nutritionOverride,
  ]);

  const effectiveDifficulty = difficultyOverride || parsedPreview?.difficulty || 'medium';
  const effectiveEquipment = equipmentOverride || parsedPreview?.equipment || ['nonstick-skillet'];
  const effectiveDietary = dietaryOverride || parsedPreview?.dietary || [];
  const effectiveNutrition = {
    protein:
      nutritionOverride.protein !== undefined && nutritionOverride.protein !== ''
        ? Number(nutritionOverride.protein)
        : parsedPreview?.nutrition?.protein || 30,
    fiber:
      nutritionOverride.fiber !== undefined && nutritionOverride.fiber !== ''
        ? Number(nutritionOverride.fiber)
        : parsedPreview?.nutrition?.fiber || 8,
    calories:
      nutritionOverride.calories !== undefined && nutritionOverride.calories !== ''
        ? Number(nutritionOverride.calories)
        : parsedPreview?.nutrition?.calories || 480,
    carbs:
      nutritionOverride.carbs !== undefined && nutritionOverride.carbs !== ''
        ? Number(nutritionOverride.carbs)
        : parsedPreview?.nutrition?.carbs || 45,
    fat:
      nutritionOverride.fat !== undefined && nutritionOverride.fat !== ''
        ? Number(nutritionOverride.fat)
        : parsedPreview?.nutrition?.fat || 16,
  };

  const populateImportFields = (data) => {
    setTitle(data.title || '');
    setCuisine(data.cuisine || 'Web Recipe');
    setSourceName(data.sourceName || '');
    setSourceUrl(data.sourceUrl || '');
    setServings(data.servings || 4);
    setPrepTime(data.prepTime || 12);
    setCookTime(data.cookTime || 25);
    setIngredientsText(data.ingredientsText || '');
    setStepsText(data.stepsText || '');
    setDifficultyOverride(null);
    setEquipmentOverride(null);
    setDietaryOverride(null);
    setNutritionOverride(data.providedNutrition || {});
    setImportError('');
    setTab('import');
  };

  const runSearch = async (term) => {
    const q = (term ?? query).trim();
    if (!q) return;
    setQuery(q);
    setSearching(true);
    setSearchError('');
    setHasSearched(true);
    try {
      const items = await searchOnlineRecipes(q);
      setSearchResults(items);
    } catch (err) {
      setSearchError(err?.message || 'Online search failed. Check your connection or paste a recipe URL.');
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handleSelectSearchResult = async (item) => {
    setHydratingId(item.id);
    setSearchError('');
    try {
      const data = await hydrateSearchResult(item);
      populateImportFields(data);
    } catch (err) {
      setSearchError(err?.message || 'Could not load that recipe. Try another result.');
    } finally {
      setHydratingId(null);
    }
  };

  const handleFetchUrl = async (e) => {
    e.preventDefault();
    const u = recipeUrl.trim();
    if (!u) return;
    setFetchingUrl(true);
    setImportError('');
    try {
      const data = await fetchRecipeFromUrl(u);
      populateImportFields(data);
    } catch (err) {
      setImportError(
        err?.message || 'Could not auto-fetch that URL. Paste the ingredients & instructions below instead.'
      );
    } finally {
      setFetchingUrl(false);
    }
  };

  const toggleEquip = (id) => {
    const current = effectiveEquipment;
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    setEquipmentOverride(next);
  };

  const toggleDiet = (id) => {
    const current = effectiveDietary;
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    setDietaryOverride(next);
  };

  const handleSaveImport = (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setImportError('Please enter a recipe title.');
      return;
    }
    if (!ingredientsText.trim()) {
      setImportError('Paste at least a few ingredients (one per line) so grocery lists work.');
      return;
    }

    const base = parseRawRecipeText({
      title,
      ingredientsText,
      stepsText,
      servings,
      prepTime,
      cookTime,
      cuisine,
      sourceName,
      sourceUrl: sourceUrl || null,
      providedNutrition: effectiveNutrition,
    });

    const accents = {
      simple: '#2F6B4F',
      medium: '#C85A32',
      difficult: '#7D3C2C',
    };

    const created = addCustomRecipe({
      ...base,
      difficulty: effectiveDifficulty,
      accent: accents[effectiveDifficulty],
      equipment: effectiveEquipment,
      dietary: Array.from(new Set(effectiveDietary)),
      nutrition: effectiveNutrition,
    });

    if (addToPlan) {
      assignRecipeToPlan(created);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1F1A17]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] bg-[#FAF7F2] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#E7E0D6] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header + Tabs */}
        <div className="px-5 sm:px-6 pt-5 pb-4 bg-white border-b border-[#E7E0D6] space-y-3.5 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1F1A17]">
                Add a Real Recipe
              </h2>
              <p className="text-xs text-[#7A6F64] mt-0.5">
                Search live online recipe databases or import any recipe by URL or pasted ingredients &amp; instructions.
              </p>
            </div>
            <button
              onClick={onClose}
              aria-label="Close modal"
              className="p-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DC] border border-[#E7E0D6] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5 bg-[#F2ECE2] p-1 rounded-xl border border-[#E7E0D6]">
            <button
              type="button"
              onClick={() => setTab('search')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                tab === 'search'
                  ? 'bg-white text-[#1F1A17] shadow-2xs'
                  : 'text-[#6A5F55] hover:text-[#1F1A17]'
              }`}
            >
              <Globe className="w-4 h-4 text-[#2F6B4F]" />
              <span>Search Online</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('import')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                tab === 'import'
                  ? 'bg-white text-[#1F1A17] shadow-2xs'
                  : 'text-[#6A5F55] hover:text-[#1F1A17]'
              }`}
            >
              <FileText className="w-4 h-4 text-[#C85A32]" />
              <span>Import Recipe (URL or Text)</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 sm:p-6 flex-1">
          {/* =============================================================== */}
          {/* TAB 1: SEARCH ONLINE */}
          {/* =============================================================== */}
          {tab === 'search' && (
            <div className="space-y-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runSearch(query);
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#8A7E72] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search online recipes (e.g. chicken tikka, lentil soup, salmon, shakshuka)..."
                    className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-white border border-[#E7E0D6] text-sm text-[#1F1A17] placeholder:text-[#9C9084] focus:outline-none focus:border-[#2F6B4F]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searching}
                  className="px-4 py-2.5 rounded-xl bg-[#264638] hover:bg-[#1E382D] disabled:opacity-60 text-white text-sm font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {searching ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                  <span>Search</span>
                </button>
              </form>

              {/* Quick Suggestions */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-[#7A6F64] mr-1">Try:</span>
                {QUICK_SEARCHES.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => runSearch(term)}
                    className="px-2.5 py-1 rounded-full bg-white hover:bg-[#EDF5F0] border border-[#E7E0D6] hover:border-[#9EC5B0] text-xs font-medium text-[#544B43] hover:text-[#264638] capitalize transition-colors cursor-pointer"
                  >
                    {term}
                  </button>
                ))}
              </div>

              {searchError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
                  {searchError}
                </div>
              )}

              {/* Results */}
              {searching ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-sm text-[#6A5F55]">
                  <Loader2 className="w-6 h-6 animate-spin text-[#2F6B4F]" />
                  <span>Searching real recipes online...</span>
                </div>
              ) : searchResults.length > 0 ? (
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-[#7A6F64]">
                    Found {searchResults.length} online recipes (pork, shellfish &amp; sausage filtered out)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {searchResults.map((item) => {
                      const loadingThis = hydratingId === item.id;
                      return (
                        <div
                          key={item.id}
                          className="p-3 rounded-2xl bg-white border border-[#E7E0D6] flex gap-3 items-center hover:border-[#CFC3B4] transition-colors"
                        >
                          {item.image ? (
                            <img
                              src={item.image}
                              alt={item.title}
                              className="w-16 h-16 rounded-xl object-cover shrink-0 bg-[#F4EFE6]"
                            />
                          ) : (
                            <div className="w-16 h-16 rounded-xl bg-[#EDF5F0] text-[#264638] flex items-center justify-center shrink-0">
                              <Globe className="w-5 h-5" />
                            </div>
                          )}

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="text-xs font-bold text-[#1F1A17] line-clamp-2 leading-snug">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-[#7A6F64] truncate">
                              {item.publisher} • {item.cuisine}
                            </div>
                            <button
                              type="button"
                              disabled={Boolean(hydratingId)}
                              onClick={() => handleSelectSearchResult(item)}
                              className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#264638] hover:bg-[#1E382D] disabled:opacity-60 text-white text-[11px] font-semibold cursor-pointer"
                            >
                              {loadingThis ? (
                                <>
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                  <span>Loading...</span>
                                </>
                              ) : (
                                <>
                                  <span>Import &amp; Review</span>
                                  <ArrowRight className="w-3 h-3" />
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : hasSearched ? (
                <div className="rounded-2xl bg-white border border-[#E7E0D6] p-8 text-center space-y-2">
                  <div className="text-sm font-semibold text-[#1F1A17]">
                    No direct API matches for &ldquo;{query}&rdquo;
                  </div>
                  <p className="text-xs text-[#6A5F55]">
                    Try a simpler keyword (like &ldquo;chicken&rdquo;, &ldquo;salmon&rdquo;, &ldquo;lentil&rdquo;, or &ldquo;curry&rdquo;), or find a recipe on any blog and paste its URL or text in the <strong>Import Recipe</strong> tab.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('import')}
                    className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C85A32] text-white text-xs font-semibold cursor-pointer"
                  >
                    <span>Switch to Import Recipe</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl bg-white border border-[#E7E0D6] p-6 text-center space-y-2">
                  <Sparkles className="w-6 h-6 text-[#2F6B4F] mx-auto" />
                  <div className="text-sm font-semibold text-[#1F1A17]">
                    Search Real Recipes From Across the Web
                  </div>
                  <p className="text-xs text-[#6A5F55] max-w-md mx-auto">
                    Pick a dish to search live online—or switch to <strong>Import Recipe</strong> to paste a link from Smitten Kitchen, Serious Eats, Budget Bytes, Tori Avey, or raw ingredients &amp; instructions.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 2: IMPORT RECIPE (URL OR PASTED TEXT) */}
          {/* =============================================================== */}
          {tab === 'import' && (
            <div className="space-y-5">
              {/* Quick URL Auto-Importer */}
              <form
                onSubmit={handleFetchUrl}
                className="p-4 rounded-2xl bg-white border border-[#E7E0D6] space-y-2"
              >
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#264638]">
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Option A: Auto-Import From a Recipe URL</span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={recipeUrl}
                    onChange={(e) => setRecipeUrl(e.target.value)}
                    placeholder="Paste recipe URL (e.g. https://smittenkitchen.com/...)"
                    className="flex-1 px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E7E0D6] text-sm focus:outline-none focus:border-[#2F6B4F]"
                  />
                  <button
                    type="submit"
                    disabled={fetchingUrl || !recipeUrl.trim()}
                    className="px-4 py-2 rounded-xl bg-[#264638] hover:bg-[#1E382D] disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    {fetchingUrl ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Fetching...</span>
                      </>
                    ) : (
                      <span>Fetch URL</span>
                    )}
                  </button>
                </div>
              </form>

              {importError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
                  {importError}
                </div>
              )}

              {/* Paste Ingredients & Instructions Form */}
              <form onSubmit={handleSaveImport} className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#C85A32]">
                    Option B: Paste or Review Ingredients &amp; Instructions
                  </span>
                  {sourceUrl && (
                    <a
                      href={sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2F6B4F] hover:underline"
                    >
                      <span>{sourceName || 'Original link'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                {/* Title, Source & Servings */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <label className="sm:col-span-6 block">
                    <span className="text-xs font-semibold text-[#544B43]">Recipe Title *</span>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Smitten Kitchen Braised Chickpeas"
                      className="mt-1 w-full px-3.5 py-2 rounded-xl bg-white border border-[#E7E0D6] text-sm focus:outline-none focus:border-[#2F6B4F]"
                    />
                  </label>
                  <label className="sm:col-span-3 block">
                    <span className="text-xs font-semibold text-[#544B43]">Servings</span>
                    <input
                      type="number"
                      min={1}
                      max={16}
                      value={servings}
                      onChange={(e) => setServings(Number(e.target.value) || 4)}
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#E7E0D6] text-sm font-semibold tabular-nums focus:outline-none focus:border-[#2F6B4F]"
                    />
                  </label>
                  <label className="sm:col-span-3 block">
                    <span className="text-xs font-semibold text-[#544B43]">Difficulty</span>
                    <select
                      value={effectiveDifficulty}
                      onChange={(e) => setDifficultyOverride(e.target.value)}
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#E7E0D6] text-sm font-medium focus:outline-none focus:border-[#2F6B4F]"
                    >
                      <option value="simple">Simple</option>
                      <option value="medium">Medium</option>
                      <option value="difficult">Difficult</option>
                    </select>
                  </label>
                </div>

                {/* Raw Ingredients + Raw Instructions */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-semibold text-[#544B43]">
                      Ingredients (paste 1 per line) *
                    </span>
                    <textarea
                      rows={7}
                      value={ingredientsText}
                      onChange={(e) => setIngredientsText(e.target.value)}
                      placeholder={
                        '1.5 lb chicken breast\n2 cans cannellini beans\n4 cloves garlic, minced\n5 oz baby spinach\n2 tbsp olive oil\n1 lemon'
                      }
                      className="mt-1 w-full p-3 rounded-xl bg-white border border-[#E7E0D6] text-xs font-mono leading-relaxed focus:outline-none focus:border-[#2F6B4F]"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-semibold text-[#544B43]">
                      Instructions (paste 1 step per line)
                    </span>
                    <textarea
                      rows={7}
                      value={stepsText}
                      onChange={(e) => setStepsText(e.target.value)}
                      placeholder={
                        '1. Sear chicken in a 12" skillet for 6 minutes until golden.\n2. Stir in minced garlic and beans; simmer 5 minutes.\n3. Fold in spinach and lemon juice.'
                      }
                      className="mt-1 w-full p-3 rounded-xl bg-white border border-[#E7E0D6] text-xs leading-relaxed focus:outline-none focus:border-[#2F6B4F]"
                    />
                  </label>
                </div>

                {/* Auto-Parsed Preview & Editable Macros */}
                <div className="p-4 rounded-2xl bg-white border border-[#E7E0D6] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#264638]">
                      Auto-Estimated Macros / Serving (Editable)
                    </span>
                    {parsedPreview && (
                      <span className="text-[11px] font-semibold text-[#2F6B4F] inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        Parsed {parsedPreview.ingredients.length} grocery items &amp;{' '}
                        {parsedPreview.steps.length} steps
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {[
                      { key: 'protein', label: 'Protein (g)' },
                      { key: 'fiber', label: 'Fiber (g)' },
                      { key: 'calories', label: 'Calories' },
                      { key: 'carbs', label: 'Carbs (g)' },
                      { key: 'fat', label: 'Fat (g)' },
                    ].map((m) => (
                      <label key={m.key} className="block">
                        <span className="text-[10px] font-semibold uppercase text-[#7A6F64]">
                          {m.label}
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={effectiveNutrition[m.key]}
                          onChange={(e) =>
                            setNutritionOverride((prev) => ({
                              ...prev,
                              [m.key]: e.target.value,
                            }))
                          }
                          className="mt-0.5 w-full px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E7E0D6] text-sm font-bold tabular-nums focus:outline-none focus:border-[#2F6B4F]"
                        />
                      </label>
                    ))}
                  </div>

                  {/* Equipment + Dietary Auto-Detected Pills */}
                  <div className="pt-2 border-t border-[#EFE8DC] space-y-2">
                    <div className="text-[11px] font-semibold text-[#6A5F55]">
                      Equipment Detected:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {KITCHEN_EQUIPMENT.map((eq) => {
                        const active = effectiveEquipment.includes(eq.id);
                        return (
                          <button
                            type="button"
                            key={eq.id}
                            onClick={() => toggleEquip(eq.id)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                              active
                                ? 'bg-[#C85A32] text-white border-[#C85A32]'
                                : 'bg-[#FAF7F2] text-[#6A5F55] border-[#E7E0D6]'
                            }`}
                          >
                            {eq.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="text-[11px] font-semibold text-[#6A5F55] pt-1">
                      Dietary Tags:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {DIETARY_OPTIONS.map((opt) => {
                        const active = effectiveDietary.includes(opt.id);
                        return (
                          <button
                            type="button"
                            key={opt.id}
                            onClick={() => toggleDiet(opt.id)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                              active
                                ? 'bg-[#264638] text-white border-[#264638]'
                                : 'bg-[#FAF7F2] text-[#6A5F55] border-[#E7E0D6]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#E7E0D6]">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#544B43] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={addToPlan}
                      onChange={(e) => setAddToPlan(e.target.checked)}
                      className="rounded accent-[#264638]"
                    />
                    <span>Immediately use in this week&apos;s {effectiveDifficulty} slot</span>
                  </label>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 rounded-xl bg-white border border-[#E7E0D6] text-sm font-semibold text-[#544B43] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-[#264638] hover:bg-[#1E382D] text-white text-sm font-semibold cursor-pointer"
                    >
                      Import to Catalogue
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
