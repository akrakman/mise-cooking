export const ACTIVITY_LEVELS = [
  {
    id: 'sedentary',
    label: 'Sedentary',
    multiplier: 1.2,
    detail: 'Desk job, under 5,000 steps/day, little structured exercise',
  },
  {
    id: 'light',
    label: 'Lightly Active',
    multiplier: 1.375,
    detail: 'Light workouts 1–3 days/week or 6,000–8,000 daily steps',
  },
  {
    id: 'moderate',
    label: 'Moderately Active',
    multiplier: 1.55,
    detail: 'Training 3–5 days/week or an active daily routine',
  },
  {
    id: 'very',
    label: 'Very Active',
    multiplier: 1.725,
    detail: 'Hard exercise 6–7 days/week or physically demanding job',
  },
  {
    id: 'athlete',
    label: 'Athlete',
    multiplier: 1.9,
    detail: 'Intense daily training or endurance conditioning',
  },
];

export const FITNESS_GOALS = [
  {
    id: 'cut-standard',
    label: 'Fat Loss',
    deltaPct: -0.2,
    rateLabel: '~1 lb / week loss',
    detail: '20% calorie deficit with high protein to preserve lean muscle',
  },
  {
    id: 'cut-gentle',
    label: 'Gentle Cut',
    deltaPct: -0.12,
    rateLabel: '~0.5–0.75 lb / week loss',
    detail: 'Sustainable 12% deficit with strong energy for workouts',
  },
  {
    id: 'maintain',
    label: 'Maintain / Recomp',
    deltaPct: 0,
    rateLabel: 'Weight-stable',
    detail: 'Eat at maintenance TDEE while optimizing protein & fiber quality',
  },
  {
    id: 'lean-bulk',
    label: 'Lean Muscle Gain',
    deltaPct: 0.1,
    rateLabel: '~0.5 lb / week gain',
    detail: 'Controlled 10% surplus to build muscle with minimal fat gain',
  },
  {
    id: 'bulk-plus',
    label: 'Performance Surplus',
    deltaPct: 0.15,
    rateLabel: '~0.75 lb / week gain',
    detail: '15% surplus for high-volume training or hardgainers',
  },
];

export const PROTEIN_STYLES = [
  {
    id: 'standard',
    label: 'Balanced Wellness',
    gPerLb: 0.7,
    detail: '0.7g / lb (~1.5g / kg) — strong daily satiety & general health',
  },
  {
    id: 'high',
    label: 'Active / High Protein',
    gPerLb: 0.85,
    detail: '0.85g / lb (~1.9g / kg) — ideal for strength training & recomposition',
  },
  {
    id: 'max',
    label: 'Max Muscle Retention',
    gPerLb: 1.0,
    detail: '1.0g / lb (~2.2g / kg) — best for lean cutting or heavy lifting',
  },
];

export const FIBER_STYLES = [
  {
    id: 'standard',
    label: 'Evidence-Based (14g / 1,000 kcal)',
    per1000: 14,
    detail: 'Institute of Medicine standard for heart, metabolic & digestive health',
  },
  {
    id: 'gut-boost',
    label: 'Gut-Health Boost (17g / 1,000 kcal)',
    per1000: 17,
    detail: 'Extra prebiotic fiber for high satiety and microbiome diversity',
  },
];

export const DEFAULT_CALCULATOR_PROFILE = {
  unitSystem: 'imperial', // 'imperial' | 'metric'
  sex: 'male', // 'male' | 'female' | 'neutral'
  age: 28,
  heightFt: 5,
  heightIn: 10,
  heightCm: 178,
  weightLbs: 175,
  weightKg: 79,
  bodyFatPct: '', // optional
  activityId: 'moderate',
  goalId: 'maintain',
  proteinStyleId: 'high',
  fiberStyleId: 'standard',
};

/**
 * Calculates BMR, TDEE, and recommended Protein, Fiber, Calories, Carbs, and Fat.
 */
export function calculateTdeeTargets(profile) {
  const p = { ...DEFAULT_CALCULATOR_PROFILE, ...profile };

  const weightKg =
    p.unitSystem === 'metric'
      ? Math.max(30, Number(p.weightKg) || 70)
      : Math.max(30, (Number(p.weightLbs) || 165) * 0.45359237);

  const weightLbs = weightKg / 0.45359237;

  const heightCm =
    p.unitSystem === 'metric'
      ? Math.max(100, Number(p.heightCm) || 175)
      : Math.max(100, ((Number(p.heightFt) || 5) * 12 + (Number(p.heightIn) || 0)) * 2.54);

  const age = Math.max(14, Math.min(99, Number(p.age) || 28));

  const parsedBf = p.bodyFatPct !== '' && p.bodyFatPct !== null ? Number(p.bodyFatPct) : NaN;
  const hasBodyFat = Number.isFinite(parsedBf) && parsedBf >= 4 && parsedBf <= 60;

  let bmr = 0;
  let formulaUsed = 'Mifflin-St Jeor';
  let leanMassKg = null;

  if (hasBodyFat) {
    leanMassKg = weightKg * (1 - parsedBf / 100);
    bmr = 370 + 21.6 * leanMassKg;
    formulaUsed = 'Katch-McArdle (Lean Mass)';
  } else {
    const sexOffset = p.sex === 'male' ? 5 : p.sex === 'female' ? -161 : -78;
    bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + sexOffset;
  }

  const activity = ACTIVITY_LEVELS.find((a) => a.id === p.activityId) || ACTIVITY_LEVELS[2];
  const goal = FITNESS_GOALS.find((g) => g.id === p.goalId) || FITNESS_GOALS[2];
  const proteinStyle = PROTEIN_STYLES.find((s) => s.id === p.proteinStyleId) || PROTEIN_STYLES[1];
  const fiberStyle = FIBER_STYLES.find((f) => f.id === p.fiberStyleId) || FIBER_STYLES[0];

  const tdee = bmr * activity.multiplier;
  const rawTargetCalories = tdee * (1 + goal.deltaPct);

  // Enforce safe minimum calorie floor
  const minSafeCalories = p.sex === 'female' ? 1250 : 1450;
  const calories = Math.round(Math.max(minSafeCalories, rawTargetCalories) / 10) * 10;
  const calorieDelta = Math.round(calories - tdee);

  // Protein calculation:
  // If body fat % is known, anchor to lean body mass (1.05–1.25g/lb LBM);
  // otherwise use body weight with an intelligent BMI reference cap so high-BMI users get realistic protein targets.
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);

  let effectiveWeightLbs = weightLbs;
  let proteinBasisNote = `${proteinStyle.gPerLb}g per lb body weight`;

  if (hasBodyFat && leanMassKg) {
    const leanLbs = leanMassKg / 0.45359237;
    // Scale slightly above total-weight factor because LBM is ~75-85% of total weight
    effectiveWeightLbs = leanLbs * 1.18;
    proteinBasisNote = `Scaled to ${Math.round(leanLbs)} lb lean body mass`;
  } else if (bmi > 28) {
    // Reference weight at BMI 26 to keep protein practical and achievable
    const refKg = 26 * heightM * heightM;
    effectiveWeightLbs = refKg / 0.45359237;
    proteinBasisNote = `Anchored to reference lean weight (${Math.round(effectiveWeightLbs)} lb)`;
  }

  let protein = Math.round((effectiveWeightLbs * proteinStyle.gPerLb) / 5) * 5;
  // Keep protein within sensible 18%–40% of total calories
  const minProtein = Math.round((calories * 0.18) / 4 / 5) * 5;
  const maxProtein = Math.round((calories * 0.4) / 4 / 5) * 5;
  protein = Math.max(minProtein, Math.min(maxProtein, protein));

  // Fiber calculation: 14g (or 17g) per 1,000 kcal, floored at 25g/30g
  const fiberFloor = p.sex === 'female' ? 25 : p.sex === 'male' ? 30 : 28;
  const fiber = Math.max(fiberFloor, Math.min(65, Math.round((calories / 1000) * fiberStyle.per1000)));

  // Fat calculation: ~27% of calories, minimum 0.28g/lb for hormonal health
  const fatFromPct = (calories * 0.27) / 9;
  const fatFloor = Math.min(weightLbs, effectiveWeightLbs) * 0.28;
  const fat = Math.round(Math.max(40, Math.max(fatFromPct, fatFloor)) / 5) * 5;

  // Carbs fill remaining calories
  const remainingCals = Math.max(160, calories - protein * 4 - fat * 9);
  const carbs = Math.round(remainingCals / 4 / 5) * 5;

  const totalMacroCals = protein * 4 + carbs * 4 + fat * 9;
  const macroSplit = {
    proteinPct: Math.round(((protein * 4) / totalMacroCals) * 100),
    carbsPct: Math.round(((carbs * 4) / totalMacroCals) * 100),
    fatPct: Math.round(((fat * 9) / totalMacroCals) * 100),
  };

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    calories,
    calorieDelta,
    protein,
    fiber,
    carbs,
    fat,
    bmi: Number(bmi.toFixed(1)),
    formulaUsed,
    proteinBasisNote,
    fiberBasisNote: `${fiberStyle.per1000}g per 1,000 kcal (min ${fiberFloor}g)`,
    activity,
    goal,
    macroSplit,
  };
}
