import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  Flame,
  Lock,
  Minus,
  Plus,
  RefreshCw,
  ShoppingBasket,
  SlidersHorizontal,
  Unlock,
} from 'lucide-react';
import { useCooking } from '../context/CookingContext';
import { DEFAULT_OWNED_EQUIPMENT, EQUIPMENT_MAP, getMissingEquipment } from '../data/equipment';
import {
  DIFFICULTIES,
  DIFFICULTY_META,
  getSwapAlternatives,
} from '../utils/plannerEngine';

function CompactMacroBar({ label, actual, target, remaining, color }) {
  const pct = target > 0 ? Math.min(100, Math.round((actual / target) * 100)) : 100;
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
        <span className="font-semibold text-[#544B43]">{label}</span>
        <div>
          <span className="font-bold text-[#1F1A17]">{actual}g</span>
          <span className="text-[#8A7E72]"> / {target}g</span>
          {remaining === 0 ? (
            <span className="ml-1.5 text-[11px] font-semibold text-[#2F6B4F]">✓</span>
          ) : (
            <span className="ml-1.5 text-[11px] text-[#8A7E72]">(+{remaining}g left)</span>
          )}
        </div>
      </div>
      <div className="h-2 w-full rounded-full bg-[#EFE8DC] overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

export default function WeeklyPlanView({ onSelectRecipe, onGoToGrocery, onOpenSettings }) {
  const {
    state,
    allRecipes,
    recipesLoading,
    planNutrition,
    groceryData,
    generateNewWeek,
    swapSlot,
    toggleLockSlot,
    updateSlotServings,
  } = useCooking();

  const [swapPickerSlot, setSwapPickerSlot] = useState(null);

  const recipeMap = useMemo(() => new Map(allRecipes.map((r) => [r.id, r])), [allRecipes]);
  const ownedEquipment = state.preferences.equipment || DEFAULT_OWNED_EQUIPMENT;

  if (recipesLoading && allRecipes.length === 0) {
    return (
      <div className="py-16 text-center text-sm text-[#7A6F64]">Loading your weekly plan...</div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Compact Header & Macro Strip */}
      <section className="rounded-3xl bg-white border border-[#E7E0D6] shadow-xs p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#1F1A17] leading-tight">
              This Week&apos;s Menu
            </h1>
            <div className="text-xs text-[#7A6F64] mt-0.5 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{state.goals.days} days</span>
              <span>•</span>
              <span>{planNutrition.daily.calories} kcal/day</span>
              <span>•</span>
              <span className="font-semibold text-[#2F6B4F]">
                ~${planNutrition.daily.costPerDay.toFixed(2)}/day
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={generateNewWeek}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C85A32] hover:bg-[#B24D28] text-white font-semibold text-xs sm:text-sm shadow-xs transition-all active:scale-[0.98] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>New Week</span>
            </button>

            <button
              onClick={onGoToGrocery}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#F2ECE2] text-[#1F1A17] border border-[#E7E0D6] font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
            >
              <ShoppingBasket className="w-3.5 h-3.5 text-[#264638]" />
              <span>Grocery ({groceryData.stats.remainingCount})</span>
            </button>

            {onOpenSettings && (
              <button
                onClick={onOpenSettings}
                title="Adjust targets, gear & diet"
                aria-label="Adjust targets"
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#FAF7F2] hover:bg-[#F2ECE2] text-[#544B43] border border-[#E7E0D6] cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-5 pt-1">
          <CompactMacroBar
            label="Daily Protein"
            actual={planNutrition.daily.protein}
            target={state.goals.protein}
            remaining={planNutrition.remaining.protein}
            color="#2F6B4F"
          />
          <CompactMacroBar
            label="Daily Fiber"
            actual={planNutrition.daily.fiber}
            target={state.goals.fiber}
            remaining={planNutrition.remaining.fiber}
            color="#C85A32"
          />
        </div>
      </section>

      {/* The Weekly Recipe Trio */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {DIFFICULTIES.map((diff) => {
          const slot = state.weeklyPlan.slots[diff];
          const recipe = slot ? recipeMap.get(slot.recipeId) : null;
          const meta = DIFFICULTY_META[diff];
          if (!recipe) return null;

          const totalTime = recipe.prepTime + recipe.cookTime;
          const pickerOpen = swapPickerSlot === diff;
          const missingGear = getMissingEquipment(recipe, ownedEquipment);
          const alternatives = pickerOpen
            ? getSwapAlternatives(diff, recipe.id, allRecipes, state.goals, state.preferences)
            : [];

          return (
            <article
              key={diff}
              className="group relative rounded-3xl bg-white border border-[#E7E0D6] shadow-xs hover:shadow-md transition-all flex flex-col overflow-hidden"
            >
              <div className="h-1.5 w-full" style={{ backgroundColor: recipe.accent || '#2F6B4F' }} />

              <div className="p-4 sm:p-5 flex-1 flex flex-col gap-3">
                {/* Tier + Lock & Swap */}
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${meta.badgeBg} ${meta.badgeText} ${meta.badgeBorder}`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: meta.dot }} />
                    {meta.label}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => toggleLockSlot(diff)}
                      title={slot.locked ? 'Unlock slot' : 'Lock recipe'}
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                        slot.locked
                          ? 'bg-[#264638] text-white border-[#264638]'
                          : 'bg-[#FAF7F2] text-[#6A5F55] border-[#E7E0D6] hover:text-[#1F1A17]'
                      }`}
                    >
                      {slot.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    </button>

                    <button
                      onClick={() => swapSlot(diff)}
                      title={`Shuffle ${meta.label.toLowerCase()} recipe`}
                      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFE8DC] text-[#544B43] border border-[#E7E0D6] text-xs font-medium cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Swap</span>
                    </button>

                    <button
                      onClick={() => setSwapPickerSlot(pickerOpen ? null : diff)}
                      title="Pick specific recipe"
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                        pickerOpen
                          ? 'bg-[#1F1A17] text-white border-[#1F1A17]'
                          : 'bg-[#FAF7F2] text-[#6A5F55] border-[#E7E0D6]'
                      }`}
                    >
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${pickerOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                  </div>
                </div>

                {/* Swap Picker */}
                {pickerOpen && (
                  <div className="rounded-2xl bg-[#FAF7F2] border border-[#E7E0D6] p-2 space-y-1 max-h-52 overflow-y-auto">
                    {alternatives.map((alt) => (
                      <button
                        key={alt.id}
                        onClick={() => {
                          swapSlot(diff, alt.id);
                          setSwapPickerSlot(null);
                        }}
                        className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-white text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="font-medium text-[#1F1A17] truncate">{alt.title}</span>
                        <span className="shrink-0 text-[11px] font-semibold text-[#2F6B4F] tabular-nums">
                          {alt.nutrition.protein}g P
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Title & Description */}
                <button
                  onClick={() => onSelectRecipe(recipe, slot.servings)}
                  className="text-left space-y-1.5 cursor-pointer"
                >
                  <h2 className="font-display text-lg font-semibold leading-snug text-[#1F1A17] group-hover:text-[#264638] transition-colors">
                    {recipe.title}
                  </h2>
                  <p className="text-xs text-[#6A5F55] line-clamp-2 leading-relaxed">
                    {recipe.description}
                  </p>
                </button>

                {missingGear.length > 0 && (
                  <div className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg self-start">
                    <AlertCircle className="w-3 h-3 shrink-0" />
                    <span>Needs {missingGear.map((id) => EQUIPMENT_MAP[id]?.label || id).join(', ')}</span>
                  </div>
                )}

                {/* Macros */}
                <div className="grid grid-cols-3 gap-2 pt-1 mt-auto tabular-nums text-center">
                  <div className="py-1.5 rounded-xl bg-[#EDF5F0] text-[#264638]">
                    <div className="text-[10px] font-semibold uppercase">Protein</div>
                    <div className="text-sm font-bold">{recipe.nutrition.protein}g</div>
                  </div>
                  <div className="py-1.5 rounded-xl bg-[#FDF1EB] text-[#A84420]">
                    <div className="text-[10px] font-semibold uppercase">Fiber</div>
                    <div className="text-sm font-bold">{recipe.nutrition.fiber}g</div>
                  </div>
                  <div className="py-1.5 rounded-xl bg-[#F6F1E9] text-[#544B43]">
                    <div className="text-[10px] font-semibold uppercase">Cals</div>
                    <div className="text-sm font-bold">{recipe.nutrition.calories}</div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="px-4 sm:px-5 py-3 bg-[#FAF7F2] border-t border-[#EFE8DC] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-[#6A5F55] tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    {totalTime}m
                  </span>
                  {recipe.source?.url && (
                    <a
                      href={recipe.source.url}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-[#2F6B4F] hover:underline inline-flex items-center gap-0.5"
                    >
                      <span>{recipe.source.name}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center rounded-lg bg-white border border-[#E7E0D6]">
                    <button
                      onClick={() => updateSlotServings(diff, slot.servings - 1)}
                      className="p-1 text-[#6A5F55] hover:text-[#1F1A17] cursor-pointer"
                      aria-label="Decrease servings"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="px-1.5 text-xs font-bold text-[#1F1A17] tabular-nums">
                      {slot.servings}×
                    </span>
                    <button
                      onClick={() => updateSlotServings(diff, slot.servings + 1)}
                      className="p-1 text-[#6A5F55] hover:text-[#1F1A17] cursor-pointer"
                      aria-label="Increase servings"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  <button
                    onClick={() => onSelectRecipe(recipe, slot.servings)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#264638] hover:bg-[#1E382D] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>Cook</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
