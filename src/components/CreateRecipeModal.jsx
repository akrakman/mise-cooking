import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { useCooking } from '../context/CookingContext';
import { AISLES, DIETARY_OPTIONS } from '../data/recipes';
import { KITCHEN_EQUIPMENT } from '../data/equipment';

const UNITS = ['lb', 'oz', 'cup', 'tbsp', 'tsp', 'can', 'whole', 'clove', 'bunch', 'block', 'slice', 'g'];

const EMPTY_ING = { name: '', qty: 1, unit: 'cup', aisle: 'Produce', cost: 1.5 };

export default function CreateRecipeModal({ onClose }) {
  const { addCustomRecipe, assignRecipeToPlan } = useCooking();

  const [title, setTitle] = useState('');
  const [difficulty, setDifficulty] = useState('simple');
  const [cuisine, setCuisine] = useState('Home Style');
  const [description, setDescription] = useState('');
  const [prepTime, setPrepTime] = useState(10);
  const [cookTime, setCookTime] = useState(20);
  const [defaultServings, setDefaultServings] = useState(4);
  const [costPerServing, setCostPerServing] = useState(4.0);
  const [nutrition, setNutrition] = useState({
    calories: 500,
    protein: 40,
    fiber: 12,
    carbs: 48,
    fat: 15,
  });
  const [dietary, setDietary] = useState(['high-protein', 'high-fiber']);
  const [equipment, setEquipment] = useState(['nonstick-skillet']);
  const [ingredients, setIngredients] = useState([
    { name: 'chicken breast', qty: 1.5, unit: 'lb', aisle: 'Meat & Seafood', cost: 7.5 },
    { name: 'black beans', qty: 2, unit: 'can', aisle: 'Grains, Beans & Canned', cost: 2.4 },
  ]);
  const [stepsText, setStepsText] = useState(
    'Prep and season all ingredients.\nCook protein until golden and cooked through.\nCombine with beans, aromatics, and serve warm.'
  );
  const [addToPlan, setAddToPlan] = useState(true);
  const [error, setError] = useState('');

  const toggleDiet = (id) => {
    setDietary((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));
  };

  const toggleEquip = (id) => {
    setEquipment((prev) => (prev.includes(id) ? prev.filter((e) => e !== id) : [...prev, id]));
  };

  const updateIngredient = (idx, field, val) => {
    setIngredients((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item))
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a recipe title.');
      return;
    }

    const cleanIngredients = ingredients
      .filter((i) => i.name.trim())
      .map((i) => ({
        name: i.name.trim().toLowerCase(),
        qty: Number(i.qty) || 1,
        unit: i.unit || 'whole',
        aisle: i.aisle || 'Grains, Beans & Canned',
        cost: Number(i.cost) || 1.5,
      }));

    if (cleanIngredients.length === 0) {
      setError('Add at least one ingredient so it can sync to your grocery trip.');
      return;
    }

    const steps = stepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((text) => ({ text }));

    const accents = {
      simple: '#2F6B4F',
      medium: '#C85A32',
      difficult: '#7D3C2C',
    };

    const created = addCustomRecipe({
      title: title.trim(),
      difficulty,
      equipment,
      cuisine: cuisine.trim() || 'Home Style',
      source: { name: 'My Kitchen', url: null, kind: 'custom' },
      description:
        description.trim() || 'Custom high-protein & high-fiber recipe from your personal kitchen.',
      prepTime: Math.max(0, Number(prepTime) || 0),
      cookTime: Math.max(0, Number(cookTime) || 0),
      defaultServings: Math.max(1, Number(defaultServings) || 4),
      costPerServing: Math.max(0, Number(costPerServing) || 0),
      accent: accents[difficulty],
      dietary: Array.from(new Set(dietary)),
      nutrition: {
        calories: Math.max(0, Number(nutrition.calories) || 0),
        protein: Math.max(0, Number(nutrition.protein) || 0),
        fiber: Math.max(0, Number(nutrition.fiber) || 0),
        carbs: Math.max(0, Number(nutrition.carbs) || 0),
        fat: Math.max(0, Number(nutrition.fat) || 0),
      },
      ingredients: cleanIngredients,
      steps: steps.length > 0 ? steps : [{ text: 'Prepare ingredients and cook until tender.' }],
      prepTip: 'Custom recipe — adjust batch servings anytime on your Weekly Plan.',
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
        className="w-full max-w-2xl max-h-[92vh] bg-[#FAF7F2] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#E7E0D6] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-[#E7E0D6] flex items-center justify-between shrink-0">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1F1A17]">
              Create Custom Recipe
            </h2>
            <p className="text-xs text-[#7A6F64]">
              Saved locally to your catalogue and auto-compatible with weekly planning &amp; grocery merging.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DC] border border-[#E7E0D6] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
              {error}
            </div>
          )}

          {/* Basics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="sm:col-span-2 block">
              <span className="text-xs font-semibold text-[#544B43]">Recipe Title *</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Spicy Peanut Chicken & Chickpea Bowl"
                className="mt-1 w-full px-3.5 py-2 rounded-xl bg-white border border-[#E7E0D6] text-sm focus:outline-none focus:border-[#2F6B4F]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-[#544B43]">Difficulty Tier</span>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#E7E0D6] text-sm focus:outline-none focus:border-[#2F6B4F]"
              >
                <option value="simple">Simple (Quick)</option>
                <option value="medium">Medium (Midweek)</option>
                <option value="difficult">Difficult (Weekend)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-[#544B43]">Cuisine</span>
              <input
                type="text"
                value={cuisine}
                onChange={(e) => setCuisine(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#E7E0D6] text-sm focus:outline-none focus:border-[#2F6B4F]"
              />
            </label>

            <label className="sm:col-span-2 block">
              <span className="text-xs font-semibold text-[#544B43]">Short Description</span>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="One-line appetizing summary..."
                className="mt-1 w-full px-3.5 py-2 rounded-xl bg-white border border-[#E7E0D6] text-sm focus:outline-none focus:border-[#2F6B4F]"
              />
            </label>
          </div>

          {/* Timing, Servings & Cost */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Prep (min)', val: prepTime, set: setPrepTime },
              { label: 'Cook (min)', val: cookTime, set: setCookTime },
              { label: 'Base Servings', val: defaultServings, set: setDefaultServings },
              { label: 'Est. $/Serving', val: costPerServing, set: setCostPerServing, step: 0.25 },
            ].map((f) => (
              <label key={f.label} className="block">
                <span className="text-[11px] font-semibold text-[#6A5F55]">{f.label}</span>
                <input
                  type="number"
                  step={f.step || 1}
                  min={0}
                  value={f.val}
                  onChange={(e) => f.set(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-[#E7E0D6] text-sm font-semibold tabular-nums focus:outline-none focus:border-[#2F6B4F]"
                />
              </label>
            ))}
          </div>

          {/* Macros Per Serving */}
          <div className="p-4 rounded-2xl bg-white border border-[#E7E0D6] space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#264638]">
              Nutrition Per Serving
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {[
                { key: 'protein', label: 'Protein (g)' },
                { key: 'fiber', label: 'Fiber (g)' },
                { key: 'calories', label: 'Calories' },
                { key: 'carbs', label: 'Carbs (g)' },
                { key: 'fat', label: 'Fat (g)' },
              ].map((m) => (
                <label key={m.key} className="block">
                  <span className="text-[11px] font-semibold text-[#6A5F55]">{m.label}</span>
                  <input
                    type="number"
                    min={0}
                    value={nutrition[m.key]}
                    onChange={(e) =>
                      setNutrition((prev) => ({ ...prev, [m.key]: e.target.value }))
                    }
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E7E0D6] text-sm font-bold tabular-nums focus:outline-none focus:border-[#2F6B4F]"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Equipment Needed */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#544B43]">Equipment Needed</span>
            <div className="flex flex-wrap gap-1.5">
              {KITCHEN_EQUIPMENT.map((eq) => {
                const active = equipment.includes(eq.id);
                return (
                  <button
                    type="button"
                    key={eq.id}
                    onClick={() => toggleEquip(eq.id)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#C85A32] text-white border-[#C85A32]'
                        : 'bg-white text-[#6A5F55] border-[#E7E0D6]'
                    }`}
                  >
                    {eq.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dietary Tags */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-[#544B43]">Dietary Tags</span>
            <div className="flex flex-wrap gap-1.5">
              {DIETARY_OPTIONS.map((opt) => {
                const active = dietary.includes(opt.id);
                return (
                  <button
                    type="button"
                    key={opt.id}
                    onClick={() => toggleDiet(opt.id)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#264638] text-white border-[#264638]'
                        : 'bg-white text-[#6A5F55] border-[#E7E0D6]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ingredients List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#544B43]">
                Ingredients (for {defaultServings} servings)
              </span>
              <button
                type="button"
                onClick={() => setIngredients((prev) => [...prev, { ...EMPTY_ING }])}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2F6B4F] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Ingredient
              </button>
            </div>

            <div className="space-y-2">
              {ingredients.map((ing, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    type="text"
                    value={ing.name}
                    onChange={(e) => updateIngredient(idx, 'name', e.target.value)}
                    placeholder="Ingredient name"
                    className="col-span-5 px-2.5 py-1.5 rounded-lg bg-white border border-[#E7E0D6] text-xs"
                  />
                  <input
                    type="number"
                    step="0.25"
                    min="0"
                    value={ing.qty}
                    onChange={(e) => updateIngredient(idx, 'qty', e.target.value)}
                    className="col-span-2 px-2 py-1.5 rounded-lg bg-white border border-[#E7E0D6] text-xs tabular-nums"
                  />
                  <select
                    value={ing.unit}
                    onChange={(e) => updateIngredient(idx, 'unit', e.target.value)}
                    className="col-span-2 px-1.5 py-1.5 rounded-lg bg-white border border-[#E7E0D6] text-xs"
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                  <select
                    value={ing.aisle}
                    onChange={(e) => updateIngredient(idx, 'aisle', e.target.value)}
                    className="col-span-2 px-1.5 py-1.5 rounded-lg bg-white border border-[#E7E0D6] text-xs"
                  >
                    {AISLES.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setIngredients((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="col-span-1 p-1.5 text-[#8A7E72] hover:text-rose-600 flex justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Steps */}
          <label className="block">
            <span className="text-xs font-semibold text-[#544B43]">
              Instructions (one step per line)
            </span>
            <textarea
              rows={4}
              value={stepsText}
              onChange={(e) => setStepsText(e.target.value)}
              className="mt-1 w-full p-3 rounded-xl bg-white border border-[#E7E0D6] text-sm focus:outline-none focus:border-[#2F6B4F]"
            />
          </label>

          {/* Slot into plan toggle + Submit */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#E7E0D6]">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#544B43] cursor-pointer">
              <input
                type="checkbox"
                checked={addToPlan}
                onChange={(e) => setAddToPlan(e.target.checked)}
                className="rounded accent-[#264638]"
              />
              <span>Immediately use in this week&apos;s {difficulty} slot</span>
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
                Save Recipe
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
