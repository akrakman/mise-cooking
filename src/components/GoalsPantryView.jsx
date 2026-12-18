import React, { useRef, useState } from 'react';
import {
  Calculator,
  Check,
  ChefHat,
  Download,
  Home,
  Plus,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import { useCooking } from '../context/CookingContext';
import { DIETARY_OPTIONS } from '../data/recipes';
import { DEFAULT_OWNED_EQUIPMENT, KITCHEN_EQUIPMENT } from '../data/equipment';
import { GOAL_PRESETS } from '../data/staples';
import { formatTitleCase } from '../utils/groceryEngine';

export default function GoalsPantryView({ onGoToPlan, onGoToCalculator }) {
  const {
    state,
    updateGoals,
    updatePreferences,
    toggleDietaryPref,
    toggleEquipment,
    generateNewWeek,
    addAlwaysInPantry,
    removeAlwaysInPantry,
    exportStateJson,
    importStateJson,
    resetAll,
    showToast,
  } = useCooking();

  const ownedEquipment = state.preferences.equipment || DEFAULT_OWNED_EQUIPMENT;

  const [newPantryItem, setNewPantryItem] = useState('');
  const fileInputRef = useRef(null);

  const handleAddPantry = (e) => {
    e.preventDefault();
    if (!newPantryItem.trim()) return;
    addAlwaysInPantry(newPantryItem);
    setNewPantryItem('');
  };

  const handleExport = () => {
    const blob = new Blob([exportStateJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mise-cooking-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded Mise backup JSON');
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = importStateJson(String(reader.result || ''));
      if (!ok) showToast('Invalid backup JSON file');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Section 1: Daily Nutrition Goals & Presets */}
      <section className="rounded-3xl bg-white border border-[#E7E0D6] shadow-xs p-5 sm:p-7 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#2F6B4F]">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Personal Nutrition &amp; Planning Engine</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1A17] mt-1">
              Goals, Filters &amp; Pantry
            </h1>
            <p className="text-sm text-[#6A5F55] mt-0.5">
              Set your daily protein, fiber, and full macro targets—Mise builds your weekly menu trio and grocery list around them.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {onGoToCalculator && (
              <button
                onClick={onGoToCalculator}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#EDF5F0] hover:bg-[#DCECE2] text-[#264638] border border-[#C5DFD0] text-sm font-semibold transition-colors cursor-pointer"
              >
                <Calculator className="w-4 h-4" />
                <span>TDEE Calculator</span>
              </button>
            )}
            <button
              onClick={() => {
                generateNewWeek();
                onGoToPlan();
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C85A32] hover:bg-[#B24D28] text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Apply &amp; Regenerate Week</span>
            </button>
          </div>
        </div>

        {/* Quick Presets */}
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#7A6F64]">
            Quick Goal Presets
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {GOAL_PRESETS.map((preset) => (
              <button
                key={preset.id}
                onClick={() => {
                  updateGoals(preset.goals);
                  showToast(`Applied "${preset.name}" targets`);
                }}
                className="text-left p-3.5 rounded-2xl bg-[#FAF7F2] hover:bg-[#EDF5F0] border border-[#E7E0D6] hover:border-[#9EC5B0] transition-all cursor-pointer"
              >
                <div className="text-sm font-bold text-[#1F1A17]">{preset.name}</div>
                <div className="text-[11px] text-[#6A5F55] mt-0.5">{preset.tagline}</div>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold tabular-nums">
                  <span className="text-[#264638]">{preset.goals.protein}g P</span>
                  <span className="text-[#C85A32]">{preset.goals.fiber}g F</span>
                  <span className="text-[#6A5F55]">{preset.goals.calories} kcal</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Custom Macro Inputs */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-[#EFE8DC]">
          <div className="space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-[#264638]">
              Primary Targets (Per Person / Day)
            </div>

            {/* Protein Slider */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-sm">
                <span className="font-semibold text-[#1F1A17]">Daily Protein</span>
                <span className="font-bold text-[#2F6B4F] tabular-nums">{state.goals.protein}g</span>
              </div>
              <input
                type="range"
                min={60}
                max={240}
                step={5}
                value={state.goals.protein}
                onChange={(e) => updateGoals({ protein: Number(e.target.value) })}
                className="w-full accent-[#2F6B4F]"
              />
            </div>

            {/* Fiber Slider */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-sm">
                <span className="font-semibold text-[#1F1A17]">Daily Fiber</span>
                <span className="font-bold text-[#C85A32] tabular-nums">{state.goals.fiber}g</span>
              </div>
              <input
                type="range"
                min={18}
                max={70}
                step={1}
                value={state.goals.fiber}
                onChange={(e) => updateGoals({ fiber: Number(e.target.value) })}
                className="w-full accent-[#C85A32]"
              />
            </div>

            {/* Calories Slider */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-sm">
                <span className="font-semibold text-[#1F1A17]">Daily Calories</span>
                <span className="font-bold text-[#1F1A17] tabular-nums">{state.goals.calories} kcal</span>
              </div>
              <input
                type="range"
                min={1300}
                max={3400}
                step={50}
                value={state.goals.calories}
                onChange={(e) => updateGoals({ calories: Number(e.target.value) })}
                className="w-full accent-[#1F1A17]"
              />
            </div>
          </div>

          <div className="space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-[#6A5F55]">
              Secondary Macros &amp; Batch Scope
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block p-3 rounded-xl bg-[#FAF7F2] border border-[#E7E0D6]">
                <span className="text-[11px] font-semibold uppercase text-[#7A6F64]">Carbs (g/day)</span>
                <input
                  type="number"
                  min={40}
                  max={450}
                  step={5}
                  value={state.goals.carbs}
                  onChange={(e) => updateGoals({ carbs: Number(e.target.value) || 0 })}
                  className="mt-1 w-full bg-transparent text-lg font-bold text-[#1F1A17] focus:outline-none tabular-nums"
                />
              </label>

              <label className="block p-3 rounded-xl bg-[#FAF7F2] border border-[#E7E0D6]">
                <span className="text-[11px] font-semibold uppercase text-[#7A6F64]">Fat (g/day)</span>
                <input
                  type="number"
                  min={25}
                  max={160}
                  step={5}
                  value={state.goals.fat}
                  onChange={(e) => updateGoals({ fat: Number(e.target.value) || 0 })}
                  className="mt-1 w-full bg-transparent text-lg font-bold text-[#1F1A17] focus:outline-none tabular-nums"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E7E0D6] space-y-1.5">
                <span className="text-[11px] font-semibold uppercase text-[#7A6F64]">
                  Days Planned
                </span>
                <div className="flex gap-1">
                  {[3, 5, 7].map((d) => (
                    <button
                      key={d}
                      onClick={() => updateGoals({ days: d }, true)}
                      className={`flex-1 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        state.goals.days === d
                          ? 'bg-[#264638] text-white'
                          : 'bg-white text-[#544B43] border border-[#E7E0D6]'
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E7E0D6] space-y-1.5">
                <span className="text-[11px] font-semibold uppercase text-[#7A6F64]">
                  Household Size
                </span>
                <div className="flex gap-1">
                  {[1, 2, 3, 4].map((h) => (
                    <button
                      key={h}
                      onClick={() => updateGoals({ householdSize: h }, true)}
                      className={`flex-1 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        state.goals.householdSize === h
                          ? 'bg-[#264638] text-white'
                          : 'bg-white text-[#544B43] border border-[#E7E0D6]'
                      }`}
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: My Kitchen Equipment */}
      <section className="rounded-3xl bg-white border border-[#E7E0D6] p-5 sm:p-7 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ChefHat className="w-5 h-5 text-[#2F6B4F] mt-0.5 shrink-0" />
            <div>
              <h2 className="font-display text-xl font-semibold text-[#1F1A17]">
                My Kitchen Equipment ({ownedEquipment.length} selected)
              </h2>
              <p className="text-sm text-[#6A5F55]">
                Tell Mise which pots, pans, and appliances you own so it never suggests recipes you can&apos;t cook.
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E7E0D6] text-xs font-semibold text-[#1F1A17] cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={state.preferences.onlyOwnedEquipment ?? true}
              onChange={(e) => updatePreferences({ onlyOwnedEquipment: e.target.checked })}
              className="rounded accent-[#264638]"
            />
            <span>Only plan recipes I can cook</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {KITCHEN_EQUIPMENT.map((item) => {
            const owned = ownedEquipment.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleEquipment(item.id)}
                className={`text-left p-3.5 rounded-2xl border flex items-start justify-between gap-3 transition-all cursor-pointer ${
                  owned
                    ? 'bg-[#EDF5F0] border-[#82B59A]'
                    : 'bg-[#FAF7F2] border-[#E7E0D6] hover:border-[#CFC3B4]'
                }`}
              >
                <div>
                  <div className="text-sm font-bold text-[#1F1A17]">{item.label}</div>
                  <p className="text-[11px] text-[#6A5F55] mt-0.5 leading-snug">{item.detail}</p>
                </div>
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 border ${
                    owned
                      ? 'bg-[#264638] border-[#264638] text-white'
                      : 'bg-white border-[#CFC3B4]'
                  }`}
                >
                  {owned && <Check className="w-3 h-3 stroke-[3]" />}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 3: Dietary Preferences & Max Prep Time */}
      <section className="rounded-3xl bg-white border border-[#E7E0D6] p-5 sm:p-7 space-y-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#1F1A17]">
            Dietary Preferences &amp; Exclusions
          </h2>
          <p className="text-sm text-[#6A5F55]">
            Active filters guide &ldquo;Generate New Week&rdquo; and recipe swaps automatically.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {DIETARY_OPTIONS.map((opt) => {
            const active = state.preferences.dietary.includes(opt.id);
            return (
              <button
                key={opt.id}
                onClick={() => toggleDietaryPref(opt.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#264638] text-white border-[#264638]'
                    : 'bg-[#FAF7F2] text-[#544B43] border-[#E7E0D6] hover:border-[#CFC3B4]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="pt-2 flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-[#6A5F55]">Max Total Recipe Time:</span>
          {[
            { label: 'No Limit', val: null },
            { label: 'Under 30 min', val: 30 },
            { label: 'Under 45 min', val: 45 },
            { label: 'Under 65 min', val: 65 },
          ].map((opt) => (
            <button
              key={opt.label}
              onClick={() => updatePreferences({ maxPrepTime: opt.val })}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                state.preferences.maxPrepTime === opt.val
                  ? 'bg-[#1F1A17] text-white border-[#1F1A17]'
                  : 'bg-white text-[#6A5F55] border-[#E7E0D6]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      {/* Section 3: Always-in-Pantry Staples */}
      <section className="rounded-3xl bg-white border border-[#E7E0D6] p-5 sm:p-7 space-y-4">
        <div className="flex items-start gap-2.5">
          <Home className="w-5 h-5 text-[#9A5B13] mt-0.5 shrink-0" />
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1F1A17]">
              My Always-in-Pantry Staples
            </h2>
            <p className="text-sm text-[#6A5F55]">
              Items listed here are automatically marked &ldquo;In Pantry&rdquo; on every generated grocery trip so you don&apos;t rebuy spices and basics.
            </p>
          </div>
        </div>

        <form onSubmit={handleAddPantry} className="flex gap-2 max-w-md">
          <input
            type="text"
            value={newPantryItem}
            onChange={(e) => setNewPantryItem(e.target.value)}
            placeholder="Add pantry staple (e.g. sesame oil, chia seeds)..."
            className="flex-1 px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E7E0D6] text-sm focus:outline-none focus:border-[#2F6B4F]"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#264638] hover:bg-[#1E382D] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add</span>
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {state.pantryItems.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-full bg-[#FDF6EC] border border-[#F0D9B5] text-xs font-semibold text-[#6F4312]"
            >
              <span>{formatTitleCase(item)}</span>
              <button
                onClick={() => removeAlwaysInPantry(item)}
                aria-label={`Remove ${item} from pantry`}
                className="p-0.5 rounded-full hover:bg-[#F0D9B5] cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      </section>

      {/* Section 4: Data Backup & Reset */}
      <section className="rounded-2xl bg-[#F4EFE6] border border-[#E7E0D6] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-sm font-semibold text-[#1F1A17]">Data Backup &amp; Portability</div>
          <p className="text-xs text-[#6A5F55]">
            Everything saves automatically in your browser. Export a JSON backup anytime to move across devices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E7E0D6] hover:bg-[#FAF7F2] text-xs font-semibold text-[#1F1A17] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E7E0D6] hover:bg-[#FAF7F2] text-xs font-semibold text-[#1F1A17] cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import JSON</span>
          </button>

          <button
            onClick={() => {
              if (window.confirm('Reset all goals, weekly plans, custom recipes, and pantry settings?')) {
                resetAll();
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-xs font-semibold text-rose-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset All</span>
          </button>
        </div>
      </section>
    </div>
  );
}
