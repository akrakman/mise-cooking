import React, { useMemo, useState } from 'react';
import { Check, Link2, Loader2, Sparkles, X } from 'lucide-react';
import { useCooking } from '../context/CookingContext';
import { DIETARY_OPTIONS } from '../data/recipes';
import { KITCHEN_EQUIPMENT } from '../data/equipment';
import { fetchRecipeFromUrl, parseRawRecipeText } from '../utils/recipeParser';

export default function AddRecipeModal({ onClose }) {
  const { addCustomRecipe, assignRecipeToPlan } = useCooking();

  const [recipeUrl, setRecipeUrl] = useState('');
  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [importError, setImportError] = useState('');

  const [title, setTitle] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [cuisine, setCuisine] = useState('Custom');
  const [servings, setServings] = useState(4);
  const [prepTime, setPrepTime] = useState(12);
  const [cookTime, setCookTime] = useState(25);
  const [ingredientsText, setIngredientsText] = useState('');
  const [stepsText, setStepsText] = useState('');

  const [difficultyOverride, setDifficultyOverride] = useState(null);
  const [equipmentOverride, setEquipmentOverride] = useState(null);
  const [dietaryOverride, setDietaryOverride] = useState(null);
  const [nutritionOverride, setNutritionOverride] = useState({});
  const [addToPlan, setAddToPlan] = useState(false);

  const parsedPreview = useMemo(() => {
    if (!ingredientsText.trim() && !stepsText.trim()) return null;
    return parseRawRecipeText({
      title: title || 'New Recipe',
      ingredientsText,
      stepsText,
      servings,
      prepTime,
      cookTime,
      cuisine,
      sourceName: sourceName || (sourceUrl ? undefined : 'Custom'),
      sourceUrl: sourceUrl || null,
      providedNutrition: nutritionOverride,
    });
  }, [title, ingredientsText, stepsText, servings, prepTime, cookTime, cuisine, sourceName, sourceUrl, nutritionOverride]);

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

  const handleFetchUrl = async (e) => {
    e.preventDefault();
    const cleaned = recipeUrl.trim();
    if (!cleaned) return;
    setFetchingUrl(true);
    setImportError('');
    try {
      const data = await fetchRecipeFromUrl(cleaned);
      setTitle(data.title || '');
      setCuisine(data.cuisine || 'Web Recipe');
      setSourceName(data.sourceName || '');
      setSourceUrl(data.sourceUrl || cleaned);
      setServings(data.servings || 4);
      setPrepTime(data.prepTime || 12);
      setCookTime(data.cookTime || 25);
      setIngredientsText(data.ingredientsText || '');
      setStepsText(data.stepsText || '');
      setDifficultyOverride(null);
      setEquipmentOverride(null);
      setDietaryOverride(null);
      setNutritionOverride(data.providedNutrition || {});
    } catch (err) {
      setImportError(err.message || 'Could not auto-fetch that URL — paste ingredients & steps below instead.');
    } finally {
      setFetchingUrl(false);
    }
  };

  const toggleEquip = (id) => {
    const next = effectiveEquipment.includes(id)
      ? effectiveEquipment.filter((x) => x !== id)
      : [...effectiveEquipment, id];
    setEquipmentOverride(next.length > 0 ? next : ['nonstick-skillet']);
  };

  const toggleDiet = (id) => {
    const next = effectiveDietary.includes(id)
      ? effectiveDietary.filter((x) => x !== id)
      : [...effectiveDietary, id];
    setDietaryOverride(next);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!title.trim() || !parsedPreview) return;

    const saved = addCustomRecipe({
      ...parsedPreview,
      title: title.trim(),
      difficulty: effectiveDifficulty,
      equipment: effectiveEquipment,
      dietary: effectiveDietary,
      nutrition: effectiveNutrition,
      defaultServings: Math.max(1, Number(servings) || 4),
      prepTime: Math.max(0, Number(prepTime) || 10),
      cookTime: Math.max(0, Number(cookTime) || 20),
    });

    if (addToPlan) assignRecipeToPlan(saved);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FAF7F2] w-full sm:max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl border border-[#E7E0D6] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-white border-b border-[#E7E0D6] flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1F1A17]">Add Recipe</h2>
            <p className="text-xs text-[#7A6F64]">Import from a URL or paste ingredients &amp; steps</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Add Recipe"
            className="w-8 h-8 rounded-xl flex items-center justify-center text-[#6A5F55] hover:bg-[#F2ECE2] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* URL Auto-Importer */}
          <form onSubmit={handleFetchUrl} className="bg-white rounded-2xl border border-[#E7E0D6] p-3.5 space-y-2">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6A5F55]">
              Import from URL
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Link2 className="w-4 h-4 text-[#8A7E72] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  value={recipeUrl}
                  onChange={(e) => setRecipeUrl(e.target.value)}
                  placeholder="https://smittenkitchen.com/..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E0D7CA] text-sm text-[#1F1A17]"
                />
              </div>
              <button
                type="submit"
                disabled={fetchingUrl || !recipeUrl.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#264638] hover:bg-[#1E382D] disabled:opacity-50 text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                {fetchingUrl ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{fetchingUrl ? 'Fetching...' : 'Import'}</span>
              </button>
            </div>
            {importError && <p className="text-xs text-[#A94438]">{importError}</p>}
          </form>

          {/* Main Form */}
          <form id="add-recipe-form" onSubmit={handleSave} className="space-y-4">
            <div className="bg-white rounded-2xl border border-[#E7E0D6] p-4 space-y-3">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Recipe title"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E0D7CA] text-sm font-semibold text-[#1F1A17]"
              />

              <div className="grid grid-cols-3 gap-2.5">
                <label className="block">
                  <span className="text-[11px] font-semibold text-[#7A6F64]">Servings</span>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={servings}
                    onChange={(e) => setServings(Number(e.target.value) || 4)}
                    className="mt-1 w-full px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E0D7CA] text-sm font-semibold tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-semibold text-[#7A6F64]">Prep (min)</span>
                  <input
                    type="number"
                    min={0}
                    value={prepTime}
                    onChange={(e) => setPrepTime(Number(e.target.value) || 0)}
                    className="mt-1 w-full px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E0D7CA] text-sm font-semibold tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-semibold text-[#7A6F64]">Cook (min)</span>
                  <input
                    type="number"
                    min={0}
                    value={cookTime}
                    onChange={(e) => setCookTime(Number(e.target.value) || 0)}
                    className="mt-1 w-full px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E0D7CA] text-sm font-semibold tabular-nums"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[11px] font-semibold text-[#7A6F64]">Ingredients (one per line)</span>
                  <textarea
                    rows={5}
                    required
                    value={ingredientsText}
                    onChange={(e) => setIngredientsText(e.target.value)}
                    placeholder={'1.5 lb chicken breast\n2 cans cannellini beans\n4 cloves garlic'}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E0D7CA] text-xs text-[#1F1A17] resize-none"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-semibold text-[#7A6F64]">Steps (one per line)</span>
                  <textarea
                    rows={5}
                    value={stepsText}
                    onChange={(e) => setStepsText(e.target.value)}
                    placeholder={'Sear chicken 6 min\nSimmer with beans and lemon 8 min'}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E0D7CA] text-xs text-[#1F1A17] resize-none"
                  />
                </label>
              </div>
            </div>

            {/* Macros & Tier */}
            <div className="bg-white rounded-2xl border border-[#E7E0D6] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6A5F55]">
                  Tier &amp; Per-Serving Macros
                </span>
                <div className="inline-flex rounded-lg bg-[#F2ECE2] p-0.5 text-xs">
                  {['simple', 'medium', 'difficult'].map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setDifficultyOverride(tier)}
                      className={`px-2.5 py-1 rounded-md capitalize cursor-pointer ${
                        effectiveDifficulty === tier
                          ? 'bg-white text-[#1F1A17] font-semibold shadow-2xs'
                          : 'text-[#6A5F55]'
                      }`}
                    >
                      {tier}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {[
                  { key: 'protein', label: 'Protein (g)' },
                  { key: 'fiber', label: 'Fiber (g)' },
                  { key: 'calories', label: 'Calories' },
                ].map((m) => (
                  <label key={m.key} className="block">
                    <span className="text-[11px] font-semibold text-[#7A6F64]">{m.label}</span>
                    <input
                      type="number"
                      min={0}
                      value={effectiveNutrition[m.key]}
                      onChange={(e) =>
                        setNutritionOverride((prev) => ({ ...prev, [m.key]: e.target.value }))
                      }
                      className="mt-1 w-full px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E0D7CA] text-sm font-bold tabular-nums"
                    />
                  </label>
                ))}
              </div>

              {/* Equipment + Dietary tags */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {KITCHEN_EQUIPMENT.slice(0, 6).map((eq) => {
                  const active = effectiveEquipment.includes(eq.id);
                  return (
                    <button
                      key={eq.id}
                      type="button"
                      onClick={() => toggleEquip(eq.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                        active
                          ? 'bg-[#EDF5F0] border-[#2F6B4F] text-[#1F3D2F]'
                          : 'bg-[#FAF7F2] border-[#E7E0D6] text-[#7A6F64]'
                      }`}
                    >
                      {eq.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {DIETARY_OPTIONS.map((opt) => {
                  const active = effectiveDietary.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleDiet(opt.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                        active
                          ? 'bg-[#264638] border-[#264638] text-white'
                          : 'bg-[#FAF7F2] border-[#E7E0D6] text-[#7A6F64]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-white border-t border-[#E7E0D6] flex items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#544B43] cursor-pointer">
            <input
              type="checkbox"
              checked={addToPlan}
              onChange={(e) => setAddToPlan(e.target.checked)}
              className="accent-[#264638]"
            />
            <span>Put into this week&apos;s plan</span>
          </label>

          <button
            type="submit"
            form="add-recipe-form"
            disabled={!title.trim() || !ingredientsText.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C85A32] hover:bg-[#B24D28] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Save Recipe</span>
          </button>
        </div>
      </div>
    </div>
  );
}
