import React, { useMemo } from 'react';
import {
  Activity,
  ArrowRight,
  Calculator,
  Check,
  Flame,
  Info,
  Sparkles,
  Target,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useCooking } from '../context/CookingContext';
import {
  ACTIVITY_LEVELS,
  DEFAULT_CALCULATOR_PROFILE,
  FIBER_STYLES,
  FITNESS_GOALS,
  PROTEIN_STYLES,
  calculateTdeeTargets,
} from '../utils/tdeeCalculator';

const PIE_COLORS = ['#2F6B4F', '#D98A2B', '#C85A32'];

export default function CalculatorView({ onGoToPlan }) {
  const { state, updateCalculatorProfile, applyCalculatedTargets } = useCooking();

  const profile = useMemo(
    () => ({ ...DEFAULT_CALCULATOR_PROFILE, ...(state.calculatorProfile || {}) }),
    [state.calculatorProfile]
  );

  const results = useMemo(() => calculateTdeeTargets(profile), [profile]);

  const pieData = useMemo(
    () => [
      { name: 'Protein', value: results.protein * 4, pct: results.macroSplit.proteinPct },
      { name: 'Carbs', value: results.carbs * 4, pct: results.macroSplit.carbsPct },
      { name: 'Fat', value: results.fat * 9, pct: results.macroSplit.fatPct },
    ],
    [results]
  );

  const handleUnitSwitch = (nextUnit) => {
    if (nextUnit === profile.unitSystem) return;
    if (nextUnit === 'metric') {
      const totalInches = (Number(profile.heightFt) || 5) * 12 + (Number(profile.heightIn) || 0);
      const cm = Math.round(totalInches * 2.54);
      const kg = Math.round((Number(profile.weightLbs) || 175) * 0.45359237);
      updateCalculatorProfile({ unitSystem: 'metric', heightCm: cm, weightKg: kg });
    } else {
      const totalInches = Math.round((Number(profile.heightCm) || 175) / 2.54);
      const ft = Math.floor(totalInches / 12);
      const inches = totalInches % 12;
      const lbs = Math.round((Number(profile.weightKg) || 79) / 0.45359237);
      updateCalculatorProfile({
        unitSystem: 'imperial',
        heightFt: ft,
        heightIn: inches,
        weightLbs: lbs,
      });
    }
  };

  const alreadyMatchesCurrent =
    state.goals.protein === results.protein &&
    state.goals.fiber === results.fiber &&
    state.goals.calories === results.calories &&
    state.goals.carbs === results.carbs &&
    state.goals.fat === results.fat;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-3xl bg-white border border-[#E7E0D6] shadow-xs p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#2F6B4F]">
            <Calculator className="w-3.5 h-3.5" />
            <span>TDEE &amp; Evidence-Based Macro Estimator</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1A17]">
            Find Your Daily Targets
          </h1>
          <p className="text-sm text-[#6A5F55]">
            Not sure how much protein, fiber, or calories to aim for? Enter your stats and activity level to calculate science-backed targets and apply them straight to your weekly meal plan.
          </p>
        </div>

        {/* Unit Switcher */}
        <div className="self-start sm:self-center inline-flex rounded-xl bg-[#F4EFE6] p-1 border border-[#E7E0D6] text-xs font-semibold shrink-0">
          <button
            onClick={() => handleUnitSwitch('imperial')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              profile.unitSystem === 'imperial'
                ? 'bg-white text-[#1F1A17] shadow-2xs'
                : 'text-[#7A6F64] hover:text-[#1F1A17]'
            }`}
          >
            US (lb / ft)
          </button>
          <button
            onClick={() => handleUnitSwitch('metric')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              profile.unitSystem === 'metric'
                ? 'bg-white text-[#1F1A17] shadow-2xs'
                : 'text-[#7A6F64] hover:text-[#1F1A17]'
            }`}
          >
            Metric (kg / cm)
          </button>
        </div>
      </section>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Inputs */}
        <div className="lg:col-span-7 space-y-5">
          {/* Step 1: Body Stats */}
          <section className="rounded-3xl bg-white border border-[#E7E0D6] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#1F1A17]">
                1. Your Body Stats
              </h2>
              <span className="text-[11px] font-medium text-[#7A6F64]">
                Used for BMR ({results.formulaUsed})
              </span>
            </div>

            {/* Sex + Age */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-[#544B43]">BMR Formula Basis</span>
                <div className="grid grid-cols-3 gap-1.5 bg-[#FAF7F2] p-1 rounded-xl border border-[#E7E0D6]">
                  {[
                    { id: 'male', label: 'Male' },
                    { id: 'female', label: 'Female' },
                    { id: 'neutral', label: 'Average' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateCalculatorProfile({ sex: opt.id })}
                      className={`py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        profile.sex === opt.id
                          ? 'bg-[#264638] text-white'
                          : 'text-[#6A5F55] hover:text-[#1F1A17]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#544B43]">Age (years)</span>
                <input
                  type="number"
                  min={14}
                  max={99}
                  value={profile.age}
                  onChange={(e) => updateCalculatorProfile({ age: Number(e.target.value) || 0 })}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E7E0D6] text-sm font-bold text-[#1F1A17] tabular-nums focus:outline-none focus:border-[#2F6B4F]"
                />
              </label>
            </div>

            {/* Height + Weight + Optional Body Fat */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {profile.unitSystem === 'imperial' ? (
                <div className="space-y-1.5">
                  <span className="text-xs font-semibold text-[#544B43]">Height</span>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="relative">
                      <input
                        type="number"
                        min={4}
                        max={7}
                        value={profile.heightFt}
                        onChange={(e) =>
                          updateCalculatorProfile({ heightFt: Number(e.target.value) || 0 })
                        }
                        className="w-full pl-3 pr-7 py-2 rounded-xl bg-[#FAF7F2] border border-[#E7E0D6] text-sm font-bold text-[#1F1A17] tabular-nums focus:outline-none focus:border-[#2F6B4F]"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#7A6F64]">
                        ft
                      </span>
                    </div>
                    <div className="relative">
                      <input
                        type="number"
                        min={0}
                        max={11}
                        value={profile.heightIn}
                        onChange={(e) =>
                          updateCalculatorProfile({ heightIn: Number(e.target.value) || 0 })
                        }
                        className="w-full pl-3 pr-7 py-2 rounded-xl bg-[#FAF7F2] border border-[#E7E0D6] text-sm font-bold text-[#1F1A17] tabular-nums focus:outline-none focus:border-[#2F6B4F]"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-[#7A6F64]">
                        in
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#544B43]">Height (cm)</span>
                  <input
                    type="number"
                    min={120}
                    max={230}
                    value={profile.heightCm}
                    onChange={(e) =>
                      updateCalculatorProfile({ heightCm: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E7E0D6] text-sm font-bold text-[#1F1A17] tabular-nums focus:outline-none focus:border-[#2F6B4F]"
                  />
                </label>
              )}

              {profile.unitSystem === 'imperial' ? (
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#544B43]">Weight (lbs)</span>
                  <input
                    type="number"
                    min={75}
                    max={450}
                    value={profile.weightLbs}
                    onChange={(e) =>
                      updateCalculatorProfile({ weightLbs: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E7E0D6] text-sm font-bold text-[#1F1A17] tabular-nums focus:outline-none focus:border-[#2F6B4F]"
                  />
                </label>
              ) : (
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#544B43]">Weight (kg)</span>
                  <input
                    type="number"
                    min={35}
                    max={220}
                    value={profile.weightKg}
                    onChange={(e) =>
                      updateCalculatorProfile({ weightKg: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E7E0D6] text-sm font-bold text-[#1F1A17] tabular-nums focus:outline-none focus:border-[#2F6B4F]"
                  />
                </label>
              )}

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#544B43]">
                  Body Fat % <span className="font-normal text-[#8A7E72]">(optional)</span>
                </span>
                <input
                  type="number"
                  min={5}
                  max={55}
                  placeholder="Auto"
                  value={profile.bodyFatPct}
                  onChange={(e) => updateCalculatorProfile({ bodyFatPct: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E7E0D6] text-sm font-bold text-[#1F1A17] placeholder:font-normal placeholder:text-[#9C9084] tabular-nums focus:outline-none focus:border-[#2F6B4F]"
                />
              </label>
            </div>
          </section>

          {/* Step 2: Activity Level */}
          <section className="rounded-3xl bg-white border border-[#E7E0D6] p-5 sm:p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#2F6B4F]" />
              <h2 className="font-display text-lg font-semibold text-[#1F1A17]">
                2. Weekly Activity Level
              </h2>
            </div>

            <div className="space-y-2">
              {ACTIVITY_LEVELS.map((act) => {
                const selected = profile.activityId === act.id;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => updateCalculatorProfile({ activityId: act.id })}
                    className={`w-full text-left p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#EDF5F0] border-[#82B59A]'
                        : 'bg-[#FAF7F2] border-[#E7E0D6] hover:border-[#CFC3B4]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-[#1F1A17]">{act.label}</span>
                        <span className="text-[11px] font-semibold text-[#466E5A] tabular-nums">
                          ×{act.multiplier}
                        </span>
                      </div>
                      <p className="text-xs text-[#6A5F55] mt-0.5">{act.detail}</p>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                        selected
                          ? 'bg-[#264638] border-[#264638] text-white'
                          : 'bg-white border-[#CFC3B4]'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 3: Goal + Protein & Fiber Priority */}
          <section className="rounded-3xl bg-white border border-[#E7E0D6] p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-[#C85A32]" />
              <h2 className="font-display text-lg font-semibold text-[#1F1A17]">
                3. Goal &amp; Nutrition Priorities
              </h2>
            </div>

            {/* Fitness Goal Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {FITNESS_GOALS.map((g) => {
                const selected = profile.goalId === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => updateCalculatorProfile({ goalId: g.id })}
                    className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#FDF0EA] border-[#DF987D]'
                        : 'bg-[#FAF7F2] border-[#E7E0D6] hover:border-[#CFC3B4]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#1F1A17]">{g.label}</span>
                      <span className="text-[11px] font-semibold text-[#A54420] tabular-nums">
                        {g.deltaPct === 0
                          ? '0%'
                          : `${g.deltaPct > 0 ? '+' : ''}${Math.round(g.deltaPct * 100)}%`}
                      </span>
                    </div>
                    <div className="text-[11px] font-medium text-[#7A6F64] mt-0.5">
                      {g.rateLabel}
                    </div>
                    <p className="text-[11px] text-[#6A5F55] mt-1 leading-snug">{g.detail}</p>
                  </button>
                );
              })}
            </div>

            {/* Protein Style */}
            <div className="space-y-2 pt-2 border-t border-[#EFE8DC]">
              <span className="text-xs font-bold uppercase tracking-wider text-[#264638]">
                Protein Target Style
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {PROTEIN_STYLES.map((ps) => {
                  const selected = profile.proteinStyleId === ps.id;
                  return (
                    <button
                      key={ps.id}
                      type="button"
                      onClick={() => updateCalculatorProfile({ proteinStyleId: ps.id })}
                      className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#264638] text-white border-[#264638]'
                          : 'bg-[#FAF7F2] text-[#1F1A17] border-[#E7E0D6] hover:border-[#CFC3B4]'
                      }`}
                    >
                      <div className="text-xs font-bold">{ps.label}</div>
                      <div
                        className={`text-[11px] mt-1 leading-snug ${
                          selected ? 'text-[#D6E3DC]' : 'text-[#6A5F55]'
                        }`}
                      >
                        {ps.detail}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Fiber Style */}
            <div className="space-y-2 pt-2 border-t border-[#EFE8DC]">
              <span className="text-xs font-bold uppercase tracking-wider text-[#A54420]">
                Fiber Target Style
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {FIBER_STYLES.map((fs) => {
                  const selected = profile.fiberStyleId === fs.id;
                  return (
                    <button
                      key={fs.id}
                      type="button"
                      onClick={() => updateCalculatorProfile({ fiberStyleId: fs.id })}
                      className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#C85A32] text-white border-[#C85A32]'
                          : 'bg-[#FAF7F2] text-[#1F1A17] border-[#E7E0D6] hover:border-[#CFC3B4]'
                      }`}
                    >
                      <div className="text-xs font-bold">{fs.label}</div>
                      <div
                        className={`text-[11px] mt-1 leading-snug ${
                          selected ? 'text-[#FCE5DC]' : 'text-[#6A5F55]'
                        }`}
                      >
                        {fs.detail}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Live Results + Visual Split + Apply CTA */}
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-22">
          <section className="rounded-3xl bg-white border border-[#E7E0D6] shadow-sm overflow-hidden">
            {/* Energy Pipeline Banner */}
            <div className="bg-[#264638] text-[#FAF7F2] p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#CDE0D5]">
                  Your Personalized Daily Plan
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white/15 text-white">
                  <Flame className="w-3 h-3 text-[#F4B97A]" />
                  {results.goal.label}
                </span>
              </div>

              {/* BMR -> TDEE -> Target Calories */}
              <div className="grid grid-cols-3 gap-2 tabular-nums">
                <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#BBD2C5]">
                    BMR (Rest)
                  </div>
                  <div className="text-lg font-bold text-white mt-0.5">{results.bmr}</div>
                  <div className="text-[10px] text-[#BBD2C5]">kcal/day</div>
                </div>

                <div className="rounded-2xl bg-white/8 border border-white/10 p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#BBD2C5]">
                    TDEE (Maint.)
                  </div>
                  <div className="text-lg font-bold text-white mt-0.5">{results.tdee}</div>
                  <div className="text-[10px] text-[#BBD2C5]">kcal/day</div>
                </div>

                <div className="rounded-2xl bg-[#C85A32] p-3 shadow-xs">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#FCE5DC]">
                    Daily Target
                  </div>
                  <div className="text-lg font-bold text-white mt-0.5">{results.calories}</div>
                  <div className="text-[10px] text-[#FCE5DC]">
                    {results.calorieDelta === 0
                      ? 'Maintenance'
                      : `${results.calorieDelta > 0 ? '+' : ''}${results.calorieDelta} kcal`}
                  </div>
                </div>
              </div>
            </div>

            {/* Recommended Macro Targets */}
            <div className="p-5 sm:p-6 space-y-5">
              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="p-4 rounded-2xl bg-[#EDF5F0] border border-[#C5DFD0]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#2F6B4F]">
                    Daily Protein
                  </div>
                  <div className="text-3xl font-bold text-[#1F3C2F] mt-1">
                    {results.protein}
                    <span className="text-base font-semibold ml-0.5">g</span>
                  </div>
                  <div className="text-[11px] text-[#466E5A] mt-1">
                    {results.macroSplit.proteinPct}% of calories
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#FDF0EA] border border-[#F0C8B8]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#A54420]">
                    Daily Fiber
                  </div>
                  <div className="text-3xl font-bold text-[#8A3516] mt-1">
                    {results.fiber}
                    <span className="text-base font-semibold ml-0.5">g</span>
                  </div>
                  <div className="text-[11px] text-[#B55B38] mt-1">Gut &amp; satiety goal</div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D6]">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7A6F64]">
                    Daily Carbs
                  </div>
                  <div className="text-xl font-bold text-[#1F1A17] mt-0.5">
                    {results.carbs}g{' '}
                    <span className="text-xs font-medium text-[#7A6F64]">
                      ({results.macroSplit.carbsPct}%)
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E7E0D6]">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7A6F64]">
                    Daily Fat
                  </div>
                  <div className="text-xl font-bold text-[#1F1A17] mt-0.5">
                    {results.fat}g{' '}
                    <span className="text-xs font-medium text-[#7A6F64]">
                      ({results.macroSplit.fatPct}%)
                    </span>
                  </div>
                </div>
              </div>

              {/* Donut Chart Macro Split */}
              <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#EFE8DC]">
                <div className="w-24 h-24 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={26}
                        outerRadius={42}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {pieData.map((entry, idx) => (
                          <Cell key={entry.name} fill={PIE_COLORS[idx]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val) => [`${val} kcal`, 'Energy']}
                        contentStyle={{
                          backgroundColor: '#1F1A17',
                          border: 'none',
                          borderRadius: '10px',
                          color: '#FAF7F2',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-1.5 flex-1 text-xs">
                  <div className="font-semibold text-[#1F1A17]">Calorie Macro Split</div>
                  {pieData.map((item, idx) => (
                    <div key={item.name} className="flex items-center justify-between tabular-nums">
                      <span className="inline-flex items-center gap-1.5 text-[#544B43]">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: PIE_COLORS[idx] }}
                        />
                        {item.name}
                      </span>
                      <span className="font-semibold text-[#1F1A17]">
                        {item.pct}% ({item.value} kcal)
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Primary Apply CTAs */}
              <div className="space-y-2.5">
                <button
                  onClick={() => {
                    applyCalculatedTargets(results, true);
                    onGoToPlan();
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-[#264638] hover:bg-[#1E382D] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-[#F4B97A]" />
                  <span>Apply Targets &amp; Generate My Week</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  onClick={() => applyCalculatedTargets(results, false)}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    alreadyMatchesCurrent
                      ? 'bg-[#EDF5F0] text-[#264638] border-[#B9D9C7]'
                      : 'bg-white hover:bg-[#FAF7F2] text-[#1F1A17] border-[#E7E0D6]'
                  }`}
                >
                  {alreadyMatchesCurrent
                    ? '✓ Currently Active as Your Daily Targets'
                    : 'Save Targets Only (Keep Current Recipes)'}
                </button>
              </div>
            </div>
          </section>

          {/* How It Works / Science Explainer */}
          <section className="rounded-2xl bg-[#FDF6EC] border border-[#F0D9B5] p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#9A5B13]">
              <Info className="w-4 h-4" />
              <span>Why These Numbers?</span>
            </div>
            <ul className="space-y-1.5 text-xs text-[#5C3D18] leading-relaxed">
              <li>
                <strong>Energy (TDEE):</strong> Estimated with <strong>{results.formulaUsed}</strong> ({results.bmr} kcal at rest) × {results.activity.multiplier} activity factor = <strong>{results.tdee} kcal</strong> maintenance.
              </li>
              <li>
                <strong>Protein ({results.protein}g):</strong> {results.proteinBasisNote} — enough to stay full and support lean muscle.
              </li>
              <li>
                <strong>Fiber ({results.fiber}g):</strong> Calculated using <strong>{results.fiberBasisNote}</strong> for digestion, steady energy, and satiety.
              </li>
            </ul>
            <p className="text-[11px] text-[#7D5728] pt-1">
              Tip: Treat TDEE as a smart starting estimate—if your weight or energy drifts differently than expected after 2–3 weeks, nudge calories by ±150 kcal in Goals.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
