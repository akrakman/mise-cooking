import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarPlus,
  Check,
  ChefHat,
  ExternalLink,
  FileText,
  Globe,
  Heart,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useCooking } from '../context/CookingContext';
import { DIETARY_OPTIONS } from '../data/recipes';
import { DEFAULT_OWNED_EQUIPMENT, EQUIPMENT_MAP, getMissingEquipment } from '../data/equipment';
import { DIFFICULTIES, DIFFICULTY_META } from '../utils/plannerEngine';

export default function CatalogueView({ onSelectRecipe, onOpenAdd }) {
  const {
    state,
    allRecipes,
    toggleFavorite,
    assignRecipeToPlan,
    removeRecipeFromCatalogue,
    restoreHiddenRecipes,
  } = useCooking();

  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState('all'); // 'all' | 'simple' | 'medium' | 'difficult'
  const [onlyMyGear, setOnlyMyGear] = useState(true);
  const [dietaryFilters, setDietaryFilters] = useState([]);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sortBy, setSortBy] = useState('macro-combo');

  const ownedEquipment = state.preferences.equipment || DEFAULT_OWNED_EQUIPMENT;

  const activePlanIds = useMemo(() => {
    return new Set(
      DIFFICULTIES.map((d) => state.weeklyPlan?.slots?.[d]?.recipeId).filter(Boolean)
    );
  }, [state.weeklyPlan]);

  const gearReadyCount = useMemo(
    () => allRecipes.filter((r) => getMissingEquipment(r, ownedEquipment).length === 0).length,
    [allRecipes, ownedEquipment]
  );

  const toggleDiet = (id) => {
    setDietaryFilters((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = allRecipes.filter((r) => {
      if (difficulty !== 'all' && r.difficulty !== difficulty) return false;
      if (onlyMyGear && getMissingEquipment(r, ownedEquipment).length > 0) return false;
      if (onlyFavorites && !state.favorites.includes(r.id)) return false;
      for (const tag of dietaryFilters) {
        if (!(r.dietary || []).includes(tag)) return false;
      }
      if (q) {
        const hay = [
          r.title,
          r.cuisine,
          r.description,
          r.source?.name || '',
          ...(r.ingredients || []).map((i) => i.name),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'protein') return (b.nutrition.protein || 0) - (a.nutrition.protein || 0);
      if (sortBy === 'fiber') return (b.nutrition.fiber || 0) - (a.nutrition.fiber || 0);
      if (sortBy === 'fastest') {
        return (a.prepTime + a.cookTime) - (b.prepTime + b.cookTime);
      }
      if (sortBy === 'budget') return (a.costPerServing || 0) - (b.costPerServing || 0);
      // macro-combo: protein + 3 * fiber
      const scoreA = (a.nutrition.protein || 0) + (a.nutrition.fiber || 0) * 2.5;
      const scoreB = (b.nutrition.protein || 0) + (b.nutrition.fiber || 0) * 2.5;
      return scoreB - scoreA;
    });
  }, [allRecipes, search, difficulty, onlyMyGear, ownedEquipment, dietaryFilters, onlyFavorites, state.favorites, sortBy]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-3xl bg-white border border-[#E7E0D6] shadow-xs p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#2F6B4F]">
              <BookOpen className="w-3.5 h-3.5" />
              <span>{allRecipes.length} High-Protein &amp; High-Fiber Recipes</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1A17] mt-1">
              Recipe Catalogue
            </h1>
            <p className="text-sm text-[#6A5F55] mt-0.5">
              Browse by difficulty, search by ingredients you want to use up, or slot any recipe directly into this week&apos;s plan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              onClick={() => onOpenAdd('search')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#264638] hover:bg-[#1E382D] text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Globe className="w-4 h-4" />
              <span>Search Online</span>
            </button>
            <button
              onClick={() => onOpenAdd('import')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C85A32] hover:bg-[#B24D28] text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>Import Recipe</span>
            </button>
          </div>
        </div>

        {/* Search + Sort + Difficulty */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[#8A7E72] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search recipes, cuisines, or ingredients (e.g. lentils, salmon)..."
              className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E7E0D6] text-sm text-[#1F1A17] placeholder:text-[#9C9084] focus:outline-none focus:border-[#2F6B4F]"
            />
          </div>

          <div className="md:col-span-4 flex items-center gap-1 bg-[#FAF7F2] p-1 rounded-xl border border-[#E7E0D6]">
            {['all', 'simple', 'medium', 'difficult'].map((d) => (
              <button
                key={d}
                onClick={() => setDifficulty(d)}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  difficulty === d
                    ? 'bg-white text-[#1F1A17] shadow-2xs'
                    : 'text-[#7A6F64] hover:text-[#1F1A17]'
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          <div className="md:col-span-3">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full py-2.5 px-3 rounded-xl bg-[#FAF7F2] border border-[#E7E0D6] text-sm font-medium text-[#1F1A17] focus:outline-none focus:border-[#2F6B4F]"
            >
              <option value="macro-combo">Sort: Best Protein + Fiber</option>
              <option value="protein">Sort: Highest Protein</option>
              <option value="fiber">Sort: Highest Fiber</option>
              <option value="fastest">Sort: Fastest Total Time</option>
              <option value="budget">Sort: Lowest Cost / Serving</option>
            </select>
          </div>
        </div>

        {/* Equipment + Favorites + Dietary Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setOnlyMyGear((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              onlyMyGear
                ? 'bg-[#264638] text-white border-[#264638]'
                : 'bg-white text-[#544B43] border-[#E7E0D6] hover:border-[#CFC3B4]'
            }`}
          >
            <ChefHat className="w-3.5 h-3.5" />
            <span>My Kitchen Gear ({gearReadyCount}/{allRecipes.length})</span>
          </button>

          <button
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              onlyFavorites
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-white text-[#6A5F55] border-[#E7E0D6] hover:border-[#CFC3B4]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-rose-600' : ''}`} />
            <span>Favorites ({state.favorites.length})</span>
          </button>

          <span className="h-4 w-px bg-[#E7E0D6] mx-1 hidden sm:inline-block" />

          {DIETARY_OPTIONS.map((opt) => {
            const active = dietaryFilters.includes(opt.id);
            return (
              <button
                key={opt.id}
                onClick={() => toggleDiet(opt.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#264638] text-white border-[#264638]'
                    : 'bg-white text-[#6A5F55] border-[#E7E0D6] hover:border-[#CFC3B4]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}

          {(dietaryFilters.length > 0 || search || difficulty !== 'all' || onlyFavorites) && (
            <button
              onClick={() => {
                setDietaryFilters([]);
                setSearch('');
                setDifficulty('all');
                setOnlyFavorites(false);
              }}
              className="text-xs font-semibold text-[#C85A32] hover:underline ml-1 cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>
      </section>

      {/* Results Count + Restore Removed */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="text-xs font-semibold text-[#7A6F64]">
          Showing {filtered.length} of {allRecipes.length} recipes
        </div>
        {(state.hiddenRecipeIds || []).length > 0 && (
          <button
            onClick={restoreHiddenRecipes}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F6B4F] hover:text-[#1E4734] hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore {state.hiddenRecipeIds.length} removed</span>
          </button>
        )}
      </div>

      {/* Recipe Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#E7E0D6] p-12 text-center space-y-2">
          <div className="text-base font-semibold text-[#1F1A17]">No recipes match those filters</div>
          <p className="text-sm text-[#7A6F64]">
            Try loosening one filter, or use <strong>Search Online</strong> / <strong>Import Recipe</strong> to add more!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((recipe) => {
            const meta = DIFFICULTY_META[recipe.difficulty] || DIFFICULTY_META.medium;
            const isFav = state.favorites.includes(recipe.id);
            const inPlan = activePlanIds.has(recipe.id);
            const totalTime = (recipe.prepTime || 0) + (recipe.cookTime || 0);

            return (
              <div
                key={recipe.id}
                className="flex flex-col rounded-2xl bg-white border border-[#E7E0D6] shadow-2xs hover:shadow-md transition-shadow overflow-hidden"
              >
                <div className="h-1.5 w-full" style={{ backgroundColor: recipe.accent || '#2F6B4F' }} />

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${meta.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                          {meta.label}
                        </span>
                        {recipe.nonMacro && (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-violet-50 text-violet-800 border border-violet-200">
                            Non-Macro
                          </span>
                        )}
                        {recipe.isCustom && (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200">
                            Imported
                          </span>
                        )}
                        {inPlan && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EDF5F0] text-[#264638]">
                            <Sparkles className="w-2.5 h-2.5" /> This Week
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => toggleFavorite(recipe.id)}
                          aria-label="Toggle favorite"
                          title="Favorite"
                          className="p-1.5 rounded-lg hover:bg-[#FAF7F2] text-[#8A7E72] hover:text-rose-600 transition-colors cursor-pointer"
                        >
                          <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Remove "${recipe.title}" from your catalogue?`)) {
                              removeRecipeFromCatalogue(recipe);
                            }
                          }}
                          aria-label="Remove recipe from catalogue"
                          title="Remove from catalogue"
                          className="p-1.5 rounded-lg hover:bg-rose-50 text-[#8A7E72] hover:text-rose-700 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-semibold">
                        <span className="uppercase tracking-wider text-[#8A7E72]">
                          {recipe.cuisine} • {totalTime} min • ~${(recipe.costPerServing || 0).toFixed(2)}/serv
                        </span>
                        {recipe.source?.kind === 'web' && recipe.source?.url ? (
                          <a
                            href={recipe.source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2F6B4F] hover:underline"
                          >
                            <span>{recipe.source.name}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : recipe.source?.name ? (
                          <span className="text-[10px] font-medium text-[#9C9084]">
                            {recipe.source.name}
                          </span>
                        ) : null}
                      </div>
                      <button
                        onClick={() => onSelectRecipe(recipe, recipe.defaultServings)}
                        className="mt-1 text-left font-display text-lg font-semibold leading-snug text-[#1F1A17] hover:text-[#2F6B4F] transition-colors cursor-pointer"
                      >
                        {recipe.title}
                      </button>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#6A5F55] line-clamp-2">
                        {recipe.description}
                      </p>
                    </div>

                    {/* Macro Badges */}
                    <div className="flex items-center gap-2 text-xs tabular-nums">
                      <span className="px-2.5 py-1 rounded-lg bg-[#EDF5F0] text-[#264638] font-bold">
                        {recipe.nutrition.protein}g P
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-[#FDF0EA] text-[#A54420] font-bold">
                        {recipe.nutrition.fiber}g F
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-[#F5F1EA] text-[#544B43] font-semibold">
                        {recipe.nutrition.calories} kcal
                      </span>
                    </div>

                    {/* Equipment & Dietary mini tags */}
                    <div className="flex flex-wrap gap-1">
                      {(recipe.equipment || []).map((eqId) => {
                        const missing = getMissingEquipment(recipe, ownedEquipment).includes(eqId);
                        const eqLabel = EQUIPMENT_MAP[eqId]?.label || eqId;
                        return (
                          <span
                            key={eqId}
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                              missing
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-[#EDF5F0]/70 text-[#264638] border-[#D4E6DB]'
                            }`}
                          >
                            {missing ? `Needs ${eqLabel}` : eqLabel}
                          </span>
                        );
                      })}
                      {(recipe.dietary || [])
                        .filter((t) => !['high-protein', 'high-fiber', 'non-macro'].includes(t))
                        .slice(0, 3)
                        .map((tag) => (
                          <span
                            key={tag}
                            className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-[#FAF7F2] border border-[#EFE8DC] text-[#7A6F64]"
                          >
                            {tag}
                          </span>
                        ))}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="pt-3 border-t border-[#EFE8DC] flex items-center gap-2">
                    <button
                      onClick={() => onSelectRecipe(recipe, recipe.defaultServings)}
                      className="flex-1 py-2 px-3 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DC] text-[#1F1A17] border border-[#E7E0D6] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      View Recipe
                    </button>
                    <button
                      onClick={() => assignRecipeToPlan(recipe)}
                      className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        inPlan
                          ? 'bg-[#EDF5F0] text-[#264638] border border-[#B9D9C7]'
                          : 'bg-[#264638] hover:bg-[#1E382D] text-white'
                      }`}
                    >
                      {inPlan ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>In Plan</span>
                        </>
                      ) : (
                        <>
                          <CalendarPlus className="w-3.5 h-3.5" />
                          <span>Use Week</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
