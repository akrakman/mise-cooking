import React, { useEffect, useState } from 'react';
import {
  CalendarPlus,
  Check,
  Clock,
  ExternalLink,
  Heart,
  Lightbulb,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { useCooking } from '../context/CookingContext';
import { DEFAULT_OWNED_EQUIPMENT, EQUIPMENT_MAP, getMissingEquipment } from '../data/equipment';
import { DIFFICULTY_META } from '../utils/plannerEngine';
import { formatFraction, formatTitleCase } from '../utils/groceryEngine';

function StepTimer({ minutes }) {
  const totalSec = minutes * 60;
  const [secondsLeft, setSecondsLeft] = useState(totalSec);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return undefined;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formatted = `${mins}:${String(secs).padStart(2, '0')}`;
  const done = secondsLeft === 0;

  return (
    <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#E7E0D6] text-xs font-semibold tabular-nums">
      <Timer className={`w-3.5 h-3.5 ${done ? 'text-emerald-600' : 'text-[#C85A32]'}`} />
      <span className={done ? 'text-emerald-700' : 'text-[#1F1A17]'}>
        {done ? 'Done!' : formatted}
      </span>
      {!done && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setRunning((r) => !r);
          }}
          className="ml-1 p-1 rounded bg-white border border-[#E7E0D6] hover:bg-[#EFE8DC] text-[#1F1A17] cursor-pointer"
          aria-label={running ? 'Pause timer' : 'Start timer'}
        >
          {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
        </button>
      )}
      {secondsLeft !== totalSec && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setRunning(false);
            setSecondsLeft(totalSec);
          }}
          className="p-1 rounded bg-white border border-[#E7E0D6] hover:bg-[#EFE8DC] text-[#7A6F64] cursor-pointer"
          aria-label="Reset timer"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}

export default function RecipeDetailModal({ recipe, initialServings, onClose }) {
  const { state, toggleFavorite, assignRecipeToPlan, removeRecipeFromCatalogue } = useCooking();
  const [servings, setServings] = useState(initialServings || recipe?.defaultServings || 4);
  const [checkedIngs, setCheckedIngs] = useState({});
  const [completedSteps, setCompletedSteps] = useState({});

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!recipe) return null;

  const meta = DIFFICULTY_META[recipe.difficulty] || DIFFICULTY_META.medium;
  const scale = servings / Math.max(1, recipe.defaultServings || 4);
  const isFav = state.favorites.includes(recipe.id);
  const totalTime = (recipe.prepTime || 0) + (recipe.cookTime || 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1F1A17]/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] bg-[#FAF7F2] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-[#E7E0D6] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Accent */}
        <div className="h-2 w-full shrink-0" style={{ backgroundColor: recipe.accent || '#2F6B4F' }} />

        {/* Modal Header */}
        <div className="px-5 sm:px-7 py-5 bg-white border-b border-[#E7E0D6] flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${meta.badgeClass}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                {meta.label}
              </span>
              {recipe.nonMacro && (
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-violet-50 text-violet-800 border border-violet-200">
                  Non-Macro · Just for Fun
                </span>
              )}
              <span className="text-xs font-semibold text-[#7A6F64] uppercase tracking-wider">
                {recipe.cuisine}
              </span>
              <span className="text-xs text-[#7A6F64] inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                Prep {recipe.prepTime}m • Cook {recipe.cookTime}m ({totalTime}m)
              </span>
            </div>

            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1A17] leading-tight">
              {recipe.title}
            </h2>
            <p className="text-sm text-[#6A5F55]">{recipe.description}</p>
            {recipe.source?.kind === 'web' && recipe.source?.url && (
              <a
                href={recipe.source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F6B4F] hover:text-[#1E4734] hover:underline pt-0.5"
              >
                <span>Adapted from {recipe.source.name} — View Original Recipe</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => toggleFavorite(recipe.id)}
              aria-label="Favorite recipe"
              title="Favorite"
              className="p-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DC] border border-[#E7E0D6] text-[#6A5F55] cursor-pointer"
            >
              <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
            </button>
            <button
              onClick={() => {
                if (window.confirm(`Remove "${recipe.title}" from your catalogue?`)) {
                  removeRecipeFromCatalogue(recipe);
                  onClose();
                }
              }}
              aria-label="Remove recipe from catalogue"
              title="Remove from catalogue"
              className="p-2 rounded-xl bg-[#FAF7F2] hover:bg-rose-50 border border-[#E7E0D6] hover:border-rose-200 text-[#6A5F55] hover:text-rose-700 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              aria-label="Close modal"
              className="p-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DC] border border-[#E7E0D6] text-[#1F1A17] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-5 sm:p-7 space-y-6">
          {/* Nutrition Strip + Servings Scaler */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white border border-[#E7E0D6]">
            <div className="grid grid-cols-5 gap-2 flex-1 tabular-nums text-center">
              <div>
                <div className="text-base font-bold text-[#264638]">{recipe.nutrition.protein}g</div>
                <div className="text-[10px] font-semibold uppercase text-[#466E5A]">Protein</div>
              </div>
              <div>
                <div className="text-base font-bold text-[#A54420]">{recipe.nutrition.fiber}g</div>
                <div className="text-[10px] font-semibold uppercase text-[#B55B38]">Fiber</div>
              </div>
              <div>
                <div className="text-base font-bold text-[#1F1A17]">{recipe.nutrition.calories}</div>
                <div className="text-[10px] font-semibold uppercase text-[#7A6F64]">kcal</div>
              </div>
              <div>
                <div className="text-base font-bold text-[#1F1A17]">{recipe.nutrition.carbs}g</div>
                <div className="text-[10px] font-semibold uppercase text-[#7A6F64]">Carbs</div>
              </div>
              <div>
                <div className="text-base font-bold text-[#1F1A17]">{recipe.nutrition.fat}g</div>
                <div className="text-[10px] font-semibold uppercase text-[#7A6F64]">Fat</div>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-2 sm:border-l sm:border-[#EFE8DC] sm:pl-4">
              <span className="text-xs font-semibold text-[#7A6F64]">Scale batch:</span>
              <div className="flex items-center gap-1 bg-[#FAF7F2] border border-[#E7E0D6] rounded-xl p-1">
                <button
                  onClick={() => setServings((s) => Math.max(1, s - 1))}
                  className="w-7 h-7 rounded-lg bg-white border border-[#E7E0D6] flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-2.5 text-sm font-bold text-[#1F1A17] tabular-nums">
                  {servings} serv
                </span>
                <button
                  onClick={() => setServings((s) => Math.min(16, s + 1))}
                  className="w-7 h-7 rounded-lg bg-white border border-[#E7E0D6] flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Equipment Needed Strip */}
          {recipe.equipment && recipe.equipment.length > 0 && (() => {
            const owned = state.preferences.equipment || DEFAULT_OWNED_EQUIPMENT;
            const missing = getMissingEquipment(recipe, owned);
            return (
              <div className="px-4 py-3 rounded-2xl bg-white border border-[#E7E0D6] flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#544B43]">Equipment needed:</span>
                <div className="flex flex-wrap gap-1.5">
                  {recipe.equipment.map((eqId) => {
                    const isMissing = missing.includes(eqId);
                    const eqLabel = EQUIPMENT_MAP[eqId]?.label || eqId;
                    return (
                      <span
                        key={eqId}
                        className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg border ${
                          isMissing
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-[#EDF5F0] text-[#264638] border-[#C5DFD0]'
                        }`}
                      >
                        {!isMissing && <Check className="w-3 h-3 stroke-[2.5]" />}
                        <span>{isMissing ? `Missing: ${eqLabel}` : eqLabel}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Two-Column Ingredients & Steps */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {/* Ingredients (Mise en Place) */}
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-[#1F1A17]">
                  Ingredients
                </h3>
                <span className="text-[11px] text-[#7A6F64]">Tap to prep-check</span>
              </div>
              <ul className="space-y-1.5">
                {(recipe.ingredients || []).map((ing, idx) => {
                  const checked = Boolean(checkedIngs[idx]);
                  const scaledQty = (Number(ing.qty) || 0) * scale;
                  const qtyStr = formatFraction(scaledQty);
                  const unitStr = ing.unit === 'whole' ? '' : ` ${ing.unit}`;
                  return (
                    <li key={idx}>
                      <button
                        onClick={() =>
                          setCheckedIngs((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                        className={`w-full text-left px-3 py-2.5 rounded-xl border flex items-start gap-2.5 transition-colors cursor-pointer ${
                          checked
                            ? 'bg-[#EDF5F0] border-[#C5DFD0] text-[#6A8376]'
                            : 'bg-white border-[#E7E0D6] hover:border-[#CFC3B4]'
                        }`}
                      >
                        <div
                          className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                            checked
                              ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white'
                              : 'border-[#CFC3B4] bg-white'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                        <span className={`text-sm ${checked ? 'line-through' : 'text-[#1F1A17]'}`}>
                          <strong className="font-semibold tabular-nums">
                            {qtyStr}
                            {unitStr}
                          </strong>{' '}
                          {formatTitleCase(ing.name)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Steps (Cook Mode) */}
            <div className="md:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-[#1F1A17]">
                  Cook Steps
                </h3>
                <span className="text-[11px] text-[#7A6F64]">Tap step when done</span>
              </div>

              <ol className="space-y-2.5">
                {(recipe.steps || []).map((stepObj, idx) => {
                  const text = typeof stepObj === 'string' ? stepObj : stepObj.text;
                  const timerMinutes = typeof stepObj === 'object' ? stepObj.timerMinutes : null;
                  const done = Boolean(completedSteps[idx]);

                  return (
                    <li
                      key={idx}
                      onClick={() =>
                        setCompletedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }))
                      }
                      className={`p-3.5 rounded-2xl border transition-colors cursor-pointer ${
                        done
                          ? 'bg-[#EDF5F0]/70 border-[#C5DFD0]'
                          : 'bg-white border-[#E7E0D6] hover:border-[#CFC3B4]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                            done
                              ? 'bg-[#2F6B4F] text-white'
                              : 'bg-[#F2ECE2] text-[#544B43]'
                          }`}
                        >
                          {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                        </span>
                        <div className="flex-1">
                          <p
                            className={`text-sm leading-relaxed ${
                              done ? 'line-through text-[#7A8A80]' : 'text-[#1F1A17]'
                            }`}
                          >
                            {text}
                          </p>
                          {timerMinutes ? <StepTimer minutes={timerMinutes} /> : null}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>

              {/* Prep Tip */}
              {recipe.prepTip && (
                <div className="p-4 rounded-2xl bg-[#FDF6EC] border border-[#F0D9B5] flex items-start gap-3">
                  <Lightbulb className="w-4 h-4 text-[#B46B17] shrink-0 mt-0.5" />
                  <div className="text-xs leading-relaxed text-[#5C3D18]">
                    <strong className="font-semibold">Meal-Prep Tip:</strong> {recipe.prepTip}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="px-5 sm:px-7 py-4 bg-white border-t border-[#E7E0D6] flex items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-[#7A6F64] tabular-nums">
            Est. cost for {servings} servings:{' '}
            <strong className="text-[#1F1A17]">
              ${((recipe.costPerServing || 0) * servings).toFixed(2)}
            </strong>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DC] text-[#544B43] text-sm font-semibold cursor-pointer"
            >
              Close
            </button>
            <button
              onClick={() => {
                assignRecipeToPlan(recipe);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#264638] hover:bg-[#1E382D] text-white text-sm font-semibold cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>Use in This Week&apos;s {meta.label} Slot</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
