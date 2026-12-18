import React, { useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  AlertCircle,
  ArrowRight,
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
  Sparkles,
  Unlock,
  Utensils,
} from 'lucide-react';
import { useCooking } from '../context/CookingContext';
import { DEFAULT_OWNED_EQUIPMENT, EQUIPMENT_MAP, getMissingEquipment } from '../data/equipment';
import {
  DIFFICULTIES,
  DIFFICULTY_META,
  getSwapAlternatives,
} from '../utils/plannerEngine';

function MacroBar({ label, actual, target, remaining, unit, barColor, badgeClass }) {
  const pct = target > 0 ? Math.min(100, Math.round((actual / target) * 100)) : 100;
  const hit = remaining === 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#6A5F55]">
            {label}
          </span>
          {hit ? (
            <span
              className={`inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${badgeClass}`}
            >
              <Check className="w-2.5 h-2.5" /> Target met
            </span>
          ) : (
            <span className="text-[11px] font-semibold text-[#8A7E72] tabular-nums">
              +{remaining}{unit} left to fill
            </span>
          )}
        </div>
        <div className="text-sm tabular-nums">
          <span className="font-bold text-[#1F1A17]">
            {actual}
            {unit}
          </span>
          <span className="text-[#8A7E72]">
            {' '}
            / {target}
            {unit}
          </span>
        </div>
      </div>
      <div className="h-2.5 w-full rounded-full bg-[#EFE8DC] overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${pct}%`,
            backgroundColor: barColor,
          }}
        />
      </div>
    </div>
  );
}

export default function WeeklyPlanView({
  onSelectRecipe,
  onGoToGrocery,
  onGoToCalculator,
  onGoToGoals,
}) {
  const {
    state,
    allRecipes,
    planNutrition,
    groceryData,
    generateNewWeek,
    swapSlot,
    toggleLockSlot,
    updateSlotServings,
    updateGoals,
  } = useCooking();

  const [swapPickerSlot, setSwapPickerSlot] = useState(null);

  const recipeMap = useMemo(() => new Map(allRecipes.map((r) => [r.id, r])), [allRecipes]);
  const ownedEquipment = state.preferences.equipment || DEFAULT_OWNED_EQUIPMENT;

  const handleGenerate = () => {
    generateNewWeek();
    confetti({
      particleCount: 36,
      spread: 55,
      origin: { y: 0.35 },
      colors: ['#2F6B4F', '#C85A32', '#D98A2B'],
    });
  };

  return (
    <div className="space-y-8">
      {/* HERO: Weekly Planner Header & Daily Macro Dashboard */}
      <section className="rounded-3xl bg-white border border-[#E7E0D6] shadow-xs overflow-hidden">
        {/* Top Forest Banner */}
        <div className="bg-[#264638] text-[#FAF7F2] px-5 sm:px-7 py-5 sm:py-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-white/12 text-[#E5EFE9]">
                <Sparkles className="w-3.5 h-3.5 text-[#F4B97A]" />
                <span>
                  {state.goals.days}-Day Batch Plan • {state.goals.householdSize}{' '}
                  {state.goals.householdSize === 1 ? 'Person' : 'People'}
                </span>
                {state.preferences.dietary.length > 0 && (
                  <span>• {state.preferences.dietary.join(', ')}</span>
                )}
              </div>
              {onGoToGoals && (
                <button
                  onClick={onGoToGoals}
                  className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[#E5EFE9] border border-white/15 transition-colors cursor-pointer"
                  title="Edit which pots, pans, and appliances you own"
                >
                  <span>
                    Gear:{' '}
                    {ownedEquipment
                      .map((id) => EQUIPMENT_MAP[id]?.label)
                      .filter(Boolean)
                      .slice(0, 4)
                      .join(', ')}
                    {ownedEquipment.length > 4 ? ` +${ownedEquipment.length - 4}` : ''}
                  </span>
                </button>
              )}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              This Week&apos;s Menu Trio
            </h1>
            <p className="text-sm text-[#D6E3DC]">
              One simple, one medium, and one difficult recipe scaled for batch cooking—plus a clear readout of the remaining daily macros to fill with breakfast or snacks.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={handleGenerate}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C85A32] hover:bg-[#B24D28] text-white font-semibold text-sm shadow-sm transition-all active:scale-[0.98] cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Generate New Week</span>
            </button>
            <button
              onClick={onGoToGrocery}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-white font-medium text-sm border border-white/15 transition-colors cursor-pointer"
            >
              <ShoppingBasket className="w-4 h-4" />
              <span>Grocery Trip ({groceryData.stats.remainingCount})</span>
            </button>
          </div>
        </div>

        {/* Inline Target Controls + Covered Macros + Remaining Macros Needed */}
        <div className="p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Quick Daily Target Adjusters */}
          <div className="lg:col-span-4 space-y-3 lg:border-r lg:border-[#EFE8DC] lg:pr-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#7A6F64]">
                Daily Targets
              </span>
              <div className="inline-flex rounded-lg bg-[#F4EFE6] p-0.5 text-xs font-medium">
                {[5, 7].map((d) => (
                  <button
                    key={d}
                    onClick={() => updateGoals({ days: d }, true)}
                    className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                      state.goals.days === d
                        ? 'bg-white text-[#1F1A17] shadow-2xs font-semibold'
                        : 'text-[#7A6F64] hover:text-[#1F1A17]'
                    }`}
                  >
                    {d} days
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block p-3 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D6] focus-within:border-[#2F6B4F]">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#2F6B4F]">
                  Protein / day
                </span>
                <div className="mt-1 flex items-baseline gap-1">
                  <input
                    type="number"
                    min={40}
                    max={300}
                    step={5}
                    value={state.goals.protein}
                    onChange={(e) =>
                      updateGoals({ protein: Math.max(20, Number(e.target.value) || 0) })
                    }
                    className="w-full bg-transparent text-xl font-bold text-[#1F1A17] focus:outline-none tabular-nums"
                  />
                  <span className="text-xs font-medium text-[#7A6F64]">g</span>
                </div>
              </label>

              <label className="block p-3 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D6] focus-within:border-[#C85A32]">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#C85A32]">
                  Fiber / day
                </span>
                <div className="mt-1 flex items-baseline gap-1">
                  <input
                    type="number"
                    min={10}
                    max={90}
                    step={2}
                    value={state.goals.fiber}
                    onChange={(e) =>
                      updateGoals({ fiber: Math.max(10, Number(e.target.value) || 0) })
                    }
                    className="w-full bg-transparent text-xl font-bold text-[#1F1A17] focus:outline-none tabular-nums"
                  />
                  <span className="text-xs font-medium text-[#7A6F64]">g</span>
                </div>
              </label>
            </div>

            <div className="flex items-center justify-between text-xs text-[#6A5F55] pt-1">
              <span>
                Covers <strong className="text-[#1F1A17]">{planNutrition.daily.mealsPerDay} cooked meals/day</strong>
              </span>
              <span className="font-semibold text-[#2F6B4F] tabular-nums">
                ~${planNutrition.daily.costPerDay.toFixed(2)}/day
              </span>
            </div>

            {onGoToCalculator && (
              <button
                onClick={onGoToCalculator}
                className="w-full text-left text-xs font-semibold text-[#2F6B4F] hover:text-[#1E4734] hover:underline flex items-center gap-1 pt-0.5 cursor-pointer"
              >
                <span>Not sure what to target? Calculate from TDEE</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Center: Covered by Your 3 Weekly Recipes */}
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#7A6F64]">
                From Weekly Recipes (Avg/Day)
              </span>
            </div>

            <MacroBar
              label="Protein"
              actual={planNutrition.daily.protein}
              target={state.goals.protein}
              remaining={planNutrition.remaining.protein}
              unit="g"
              barColor="#2F6B4F"
              badgeClass="bg-emerald-50 text-emerald-800"
            />

            <MacroBar
              label="Fiber"
              actual={planNutrition.daily.fiber}
              target={state.goals.fiber}
              remaining={planNutrition.remaining.fiber}
              unit="g"
              barColor="#C85A32"
              badgeClass="bg-orange-50 text-orange-800"
            />

            {/* Secondary Macros Covered */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="px-2.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#EFE8DC] tabular-nums">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7A6F64]">
                  Calories
                </div>
                <div className="text-sm font-bold text-[#1F1A17]">
                  {planNutrition.daily.calories}
                </div>
              </div>
              <div className="px-2.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#EFE8DC] tabular-nums">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7A6F64]">
                  Carbs
                </div>
                <div className="text-sm font-bold text-[#1F1A17]">
                  {planNutrition.daily.carbs}g
                </div>
              </div>
              <div className="px-2.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#EFE8DC] tabular-nums">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7A6F64]">
                  Fat
                </div>
                <div className="text-sm font-bold text-[#1F1A17]">
                  {planNutrition.daily.fat}g
                </div>
              </div>
            </div>
          </div>

          {/* Right: Remaining Daily Macros to Fill on Your Own */}
          <div className="lg:col-span-4 rounded-2xl bg-[#FDF6EC] border border-[#F0D9B5] p-4 space-y-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#9A5B13]">
                Remaining Daily Macros to Fill
              </div>
              <p className="text-xs text-[#6B4A20] mt-0.5">
                What you still need each day from breakfast, snacks, or sides to hit your full targets:
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 tabular-nums">
              <div className="p-2.5 rounded-xl bg-white/90 border border-[#ECD3AB]">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#2F6B4F]">
                  Protein Needed
                </div>
                <div className="text-lg font-bold text-[#1F1A17]">
                  {planNutrition.remaining.protein > 0
                    ? `+${planNutrition.remaining.protein}g`
                    : 'Covered ✓'}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-white/90 border border-[#ECD3AB]">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#C85A32]">
                  Fiber Needed
                </div>
                <div className="text-lg font-bold text-[#1F1A17]">
                  {planNutrition.remaining.fiber > 0
                    ? `+${planNutrition.remaining.fiber}g`
                    : 'Covered ✓'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
              <div className="py-1.5 px-2 rounded-lg bg-white/75 border border-[#EFE0C5]">
                <div className="text-[10px] font-semibold uppercase text-[#8A6938]">Calories</div>
                <div className="text-xs font-bold text-[#1F1A17]">
                  {planNutrition.remaining.calories > 0
                    ? `+${planNutrition.remaining.calories}`
                    : '0'}
                </div>
              </div>
              <div className="py-1.5 px-2 rounded-lg bg-white/75 border border-[#EFE0C5]">
                <div className="text-[10px] font-semibold uppercase text-[#8A6938]">Carbs</div>
                <div className="text-xs font-bold text-[#1F1A17]">
                  {planNutrition.remaining.carbs > 0 ? `+${planNutrition.remaining.carbs}g` : '0g'}
                </div>
              </div>
              <div className="py-1.5 px-2 rounded-lg bg-white/75 border border-[#EFE0C5]">
                <div className="text-[10px] font-semibold uppercase text-[#8A6938]">Fat</div>
                <div className="text-xs font-bold text-[#1F1A17]">
                  {planNutrition.remaining.fat > 0 ? `+${planNutrition.remaining.fat}g` : '0g'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: THE WEEKLY RECIPE TRIO (Simple / Medium / Difficult) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#1F1A17]">
              Your 3 Weekly Recipes
            </h2>
            <p className="text-sm text-[#6A5F55]">
              Lock any recipe you want to keep, swap individual tiers, or adjust batch servings—your grocery list updates live.
            </p>
          </div>
          <div className="text-xs font-medium text-[#7A6F64] tabular-nums">
            Total batch cooked:{' '}
            <strong className="text-[#1F1A17]">{planNutrition.totalCookedServings} servings</strong>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {DIFFICULTIES.map((diff) => {
            const meta = DIFFICULTY_META[diff];
            const slot = state.weeklyPlan.slots[diff];
            const recipe = recipeMap.get(slot?.recipeId);
            if (!recipe) return null;

            const totalTime = (recipe.prepTime || 0) + (recipe.cookTime || 0);
            const alternatives = getSwapAlternatives(
              diff,
              recipe.id,
              allRecipes,
              state.goals,
              state.preferences
            );
            const pickerOpen = swapPickerSlot === diff;
            const missingGear = getMissingEquipment(recipe, ownedEquipment);

            return (
              <div
                key={diff}
                className="relative flex flex-col rounded-2xl bg-white border border-[#E7E0D6] shadow-xs hover:shadow-md transition-shadow overflow-hidden"
              >
                {/* Top Color Bar */}
                <div className="h-1.5 w-full" style={{ backgroundColor: recipe.accent || '#2F6B4F' }} />

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    {/* Tier Badge + Lock & Swap */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${meta.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                          {meta.label}
                          <span className="opacity-70 font-normal">• {meta.timeHint}</span>
                        </span>
                        {recipe.nonMacro && (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-violet-50 text-violet-800 border border-violet-200">
                            Non-Macro
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => toggleLockSlot(diff)}
                          title={slot.locked ? 'Unlock slot' : 'Lock recipe when regenerating'}
                          className={`p-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                            slot.locked
                              ? 'bg-[#264638] text-white border-[#264638]'
                              : 'bg-[#FAF7F2] text-[#6A5F55] border-[#E7E0D6] hover:text-[#1F1A17]'
                          }`}
                        >
                          {slot.locked ? (
                            <Lock className="w-3.5 h-3.5" />
                          ) : (
                            <Unlock className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          onClick={() => swapSlot(diff)}
                          title="Shuffle to another recipe"
                          className="p-1.5 rounded-lg bg-[#FAF7F2] text-[#6A5F55] border border-[#E7E0D6] hover:text-[#1F1A17] hover:bg-[#F2ECE2] transition-colors cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setSwapPickerSlot(pickerOpen ? null : diff)}
                          title="Choose specific alternative"
                          className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                            pickerOpen
                              ? 'bg-[#1F1A17] text-white border-[#1F1A17]'
                              : 'bg-[#FAF7F2] text-[#6A5F55] border-[#E7E0D6] hover:text-[#1F1A17]'
                          }`}
                        >
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform ${
                              pickerOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Optional Swap Picker Drawer */}
                    {pickerOpen && (
                      <div className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E7E0D6] space-y-1.5 max-h-52 overflow-y-auto">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7A6F64] px-1">
                          Swap {meta.label} Option
                        </div>
                        {alternatives.map((alt) => (
                          <button
                            key={alt.id}
                            onClick={() => {
                              swapSlot(diff, alt.id);
                              setSwapPickerSlot(null);
                            }}
                            className="w-full text-left p-2 rounded-lg hover:bg-white border border-transparent hover:border-[#E7E0D6] transition-colors cursor-pointer"
                          >
                            <div className="text-xs font-semibold text-[#1F1A17] line-clamp-1">
                              {alt.title}
                            </div>
                            <div className="text-[11px] text-[#6A5F55] tabular-nums mt-0.5">
                              {alt.nutrition.protein}g P • {alt.nutrition.fiber}g F •{' '}
                              {alt.nutrition.calories} kcal • {(alt.prepTime || 0) + (alt.cookTime || 0)}m
                            </div>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Title & Description */}
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-semibold">
                        <span className="uppercase tracking-wider text-[#8A7E72]">
                          {recipe.cuisine}
                        </span>
                        {recipe.source?.kind === 'web' && recipe.source?.url ? (
                          <a
                            href={recipe.source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#2F6B4F] hover:underline"
                          >
                            <span>{recipe.source.name}</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        ) : null}
                      </div>
                      <button
                        onClick={() => onSelectRecipe(recipe, slot.servings)}
                        className="mt-1 text-left font-display text-lg font-semibold leading-snug text-[#1F1A17] hover:text-[#2F6B4F] transition-colors cursor-pointer"
                      >
                        {recipe.title}
                      </button>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#6A5F55] line-clamp-2">
                        {recipe.description}
                      </p>
                    </div>

                    {slot.relaxedFilter && (
                      <div className="flex items-center gap-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Closest match (strict filters had no {meta.label.toLowerCase()} recipes)
                        </span>
                      </div>
                    )}

                    {/* Equipment Needed Pills */}
                    {recipe.equipment && recipe.equipment.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {recipe.equipment.map((eqId) => {
                          const isMissing = missingGear.includes(eqId);
                          const eqLabel = EQUIPMENT_MAP[eqId]?.label || eqId;
                          return (
                            <span
                              key={eqId}
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                                isMissing
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-[#FAF7F2] text-[#6A5F55] border-[#EFE8DC]'
                              }`}
                            >
                              {isMissing ? `Needs ${eqLabel}` : eqLabel}
                            </span>
                          );
                        })}
                      </div>
                    )}

                    {/* Per-Serving Macro Chips */}
                    <div className="grid grid-cols-3 gap-2 pt-1 tabular-nums">
                      <div className="rounded-xl bg-[#EDF5F0] px-2.5 py-2 text-center">
                        <div className="text-base font-bold text-[#264638]">
                          {recipe.nutrition.protein}g
                        </div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#466E5A]">
                          Protein
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#FDF0EA] px-2.5 py-2 text-center">
                        <div className="text-base font-bold text-[#A54420]">
                          {recipe.nutrition.fiber}g
                        </div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#B55B38]">
                          Fiber
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#F5F1EA] px-2.5 py-2 text-center">
                        <div className="text-base font-bold text-[#1F1A17]">
                          {recipe.nutrition.calories}
                        </div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7A6F64]">
                          kcal
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Footer: Time, Cost, Batch Stepper & View Button */}
                  <div className="space-y-3 pt-3 border-t border-[#EFE8DC]">
                    <div className="flex items-center justify-between text-xs text-[#6A5F55]">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#8A7E72]" />
                        {totalTime} min
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Flame className="w-3.5 h-3.5 text-[#C85A32]" />
                        ~${(recipe.costPerServing || 0).toFixed(2)}/serving
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      {/* Batch Servings Stepper */}
                      <div className="flex items-center gap-1.5 bg-[#FAF7F2] border border-[#E7E0D6] rounded-xl p-1">
                        <button
                          onClick={() => updateSlotServings(diff, slot.servings - 1)}
                          className="w-7 h-7 rounded-lg bg-white border border-[#E7E0D6] flex items-center justify-center text-[#544B43] hover:bg-[#F2ECE2] cursor-pointer"
                          aria-label="Decrease servings"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <div className="px-2 text-center tabular-nums">
                          <span className="text-sm font-bold text-[#1F1A17]">{slot.servings}</span>
                          <span className="text-[11px] text-[#7A6F64] ml-1">serv</span>
                        </div>
                        <button
                          onClick={() => updateSlotServings(diff, slot.servings + 1)}
                          className="w-7 h-7 rounded-lg bg-white border border-[#E7E0D6] flex items-center justify-center text-[#544B43] hover:bg-[#F2ECE2] cursor-pointer"
                          aria-label="Increase servings"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        onClick={() => onSelectRecipe(recipe, slot.servings)}
                        className="flex-1 py-2 px-3 rounded-xl bg-[#1F1A17] hover:bg-[#342C27] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Utensils className="w-3.5 h-3.5" />
                        <span>View &amp; Cook</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 3: GROCERY TRIP CTA STRIP */}
      <section className="rounded-2xl bg-[#1F1A17] text-[#FAF7F2] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#E5B887]">
            Auto-Synced Grocery Trip Ready
          </div>
          <div className="text-lg font-display font-semibold">
            {groceryData.stats.toBuyCount} items to buy • Est. $
            {groceryData.stats.estimatedTripCost.toFixed(2)}
          </div>
          <p className="text-xs text-[#C7BEB5]">
            Ingredients from your 3 weekly recipes are merged by aisle—with{' '}
            {groceryData.stats.inPantryCount} pantry items already skipped (saving ~$
            {groceryData.stats.pantrySavings.toFixed(2)}).
          </p>
        </div>

        <button
          onClick={onGoToGrocery}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#FAF7F2] hover:bg-white text-[#1F1A17] font-semibold text-sm shrink-0 transition-colors cursor-pointer"
        >
          <span>Open Grocery List</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>
    </div>
  );
}
