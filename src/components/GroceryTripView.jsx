import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ClipboardCopy,
  Home,
  Plus,
  RotateCcw,
  Search,
  ShoppingBasket,
  Trash2,
} from 'lucide-react';
import { useCooking } from '../context/CookingContext';
import { AISLES } from '../data/recipes';
import { formatGroceryChecklistText } from '../utils/groceryEngine';

const AISLE_ACCENTS = {
  Produce: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Meat & Seafood': 'bg-rose-50 text-rose-800 border-rose-200',
  'Dairy & Eggs': 'bg-sky-50 text-sky-800 border-sky-200',
  'Grains, Beans & Canned': 'bg-amber-50 text-amber-800 border-amber-200',
  'Spices, Oils & Condiments': 'bg-orange-50 text-orange-800 border-orange-200',
  'Frozen & Bakery': 'bg-indigo-50 text-indigo-800 border-indigo-200',
};

export default function GroceryTripView() {
  const {
    state,
    allRecipes,
    groceryData,
    showToast,
    toggleCartItem,
    toggleTripPantry,
    clearCartChecks,
    addCustomGroceryItem,
    removeCustomGroceryItem,
  } = useCooking();

  const [filterMode, setFilterMode] = useState('to-buy'); // 'to-buy' | 'pantry' | 'cart' | 'all'
  const [search, setSearch] = useState('');
  const [collapsedAisles, setCollapsedAisles] = useState({});
  const [customName, setCustomName] = useState('');
  const [customQty, setCustomQty] = useState('1');
  const [customAisle, setCustomAisle] = useState('Produce');

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return groceryData.aisleGroups
      .map((group) => {
        const items = group.items.filter((item) => {
          if (q && !item.displayName.toLowerCase().includes(q)) return false;
          if (filterMode === 'to-buy') return !item.inPantry;
          if (filterMode === 'pantry') return item.inPantry;
          if (filterMode === 'cart') return !item.inPantry && item.inCart;
          return true;
        });
        return { ...group, items };
      })
      .filter((g) => g.items.length > 0);
  }, [groceryData.aisleGroups, filterMode, search]);

  const handleCopyChecklist = async () => {
    const text = formatGroceryChecklistText(groceryData, state.weeklyPlan, allRecipes);
    try {
      await navigator.clipboard.writeText(text);
      showToast('Grocery checklist copied to clipboard!');
    } catch {
      showToast('Could not access clipboard — check browser permissions');
    }
  };

  const handleAddCustom = (e) => {
    e.preventDefault();
    if (!customName.trim()) return;
    addCustomGroceryItem({
      name: customName,
      qtyText: customQty || '1',
      aisle: customAisle,
      cost: 0,
    });
    setCustomName('');
    setCustomQty('1');
  };

  const toggleAisleCollapse = (aisle) => {
    setCollapsedAisles((prev) => ({ ...prev, [aisle]: !prev[aisle] }));
  };

  const { stats } = groceryData;

  return (
    <div className="space-y-6">
      {/* Header & Progress Summary */}
      <section className="rounded-3xl bg-white border border-[#E7E0D6] shadow-xs p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#2F6B4F]">
              <ShoppingBasket className="w-3.5 h-3.5" />
              <span>Auto-Merged From Your Weekly Plan</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1A17] mt-1">
              Grocery Trip Checklist
            </h1>
            <p className="text-sm text-[#6A5F55] mt-0.5">
              Duplicate ingredients across your 3 weekly recipes are automatically combined and grouped by store aisle.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleCopyChecklist}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#264638] hover:bg-[#1E382D] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <ClipboardCopy className="w-3.5 h-3.5" />
              <span>Copy Checklist</span>
            </button>
            {stats.inCartCount > 0 && (
              <button
                onClick={clearCartChecks}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DC] text-[#544B43] border border-[#E7E0D6] text-xs font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Cart</span>
              </button>
            )}
          </div>
        </div>

        {/* KPI Strip + Progress Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
          <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#EFE8DC]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7A6F64]">
              Remaining
            </div>
            <div className="text-xl font-bold text-[#1F1A17] mt-0.5">
              {stats.remainingCount} <span className="text-xs font-normal text-[#7A6F64]">/ {stats.toBuyCount}</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#EDF5F0] border border-[#D4E6DB]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#2F6B4F]">
              Est. Trip Cost
            </div>
            <div className="text-xl font-bold text-[#264638] mt-0.5">
              ${stats.estimatedTripCost.toFixed(2)}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#FDF6EC] border border-[#F0D9B5]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9A5B13]">
              In Pantry Skipped
            </div>
            <div className="text-xl font-bold text-[#7A460E] mt-0.5">
              {stats.inPantryCount}{' '}
              <span className="text-xs font-medium">(~${stats.pantrySavings.toFixed(0)} saved)</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#EFE8DC]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7A6F64]">
              Cart Progress
            </div>
            <div className="text-xl font-bold text-[#1F1A17] mt-0.5">{stats.progressPct}%</div>
            <div className="mt-1.5 h-1.5 rounded-full bg-[#E7E0D6] overflow-hidden">
              <div
                className="h-full bg-[#2F6B4F] transition-all duration-300"
                style={{ width: `${stats.progressPct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Controls: Filter Pills + Search + Add Custom Item */}
      <section className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'to-buy', label: `To Buy (${stats.toBuyCount})` },
              { id: 'pantry', label: `In Pantry (${stats.inPantryCount})` },
              { id: 'cart', label: `In Cart (${stats.inCartCount})` },
              { id: 'all', label: `All (${stats.totalItems})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilterMode(tab.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                  filterMode === tab.id
                    ? 'bg-[#1F1A17] text-white'
                    : 'bg-white text-[#6A5F55] border border-[#E7E0D6] hover:text-[#1F1A17]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-[#8A7E72] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search grocery items..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#E7E0D6] text-sm text-[#1F1A17] placeholder:text-[#9C9084] focus:outline-none focus:border-[#2F6B4F]"
            />
          </div>
        </div>

        {/* Add Custom Item Bar */}
        <form
          onSubmit={handleAddCustom}
          className="rounded-2xl bg-white border border-[#E7E0D6] p-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
        >
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="Add extra item (e.g. Coffee beans, Paper towels, Oat milk)..."
            className="flex-1 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E7E0D6] text-sm focus:outline-none focus:border-[#2F6B4F]"
          />
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={customQty}
              onChange={(e) => setCustomQty(e.target.value)}
              placeholder="Qty"
              className="w-24 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E7E0D6] text-sm focus:outline-none focus:border-[#2F6B4F]"
            />
            <select
              value={customAisle}
              onChange={(e) => setCustomAisle(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E7E0D6] text-sm text-[#1F1A17] focus:outline-none focus:border-[#2F6B4F]"
            >
              {AISLES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#C85A32] hover:bg-[#B24D28] text-white text-xs font-semibold shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </div>
        </form>
      </section>

      {/* Aisle Groups */}
      <section className="space-y-4">
        {filteredGroups.length === 0 ? (
          <div className="rounded-3xl bg-white border border-[#E7E0D6] p-10 text-center space-y-2">
            <div className="text-base font-semibold text-[#1F1A17]">No items match this view</div>
            <p className="text-sm text-[#7A6F64]">
              Try switching filters or clearing your search box.
            </p>
          </div>
        ) : (
          filteredGroups.map((group) => {
            const isCollapsed = Boolean(collapsedAisles[group.aisle]);
            const checkedCount = group.items.filter((i) => i.inCart).length;
            const badgeStyle =
              AISLE_ACCENTS[group.aisle] || 'bg-stone-100 text-stone-700 border-stone-200';

            return (
              <div
                key={group.aisle}
                className="rounded-2xl bg-white border border-[#E7E0D6] overflow-hidden shadow-2xs"
              >
                <button
                  onClick={() => toggleAisleCollapse(group.aisle)}
                  className="w-full px-4 sm:px-5 py-3.5 bg-[#FAF7F2] border-b border-[#EFE8DC] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${badgeStyle}`}>
                      {group.aisle}
                    </span>
                    <span className="text-xs font-medium text-[#7A6F64] tabular-nums">
                      {group.items.length} {group.items.length === 1 ? 'item' : 'items'}
                      {filterMode === 'to-buy' && checkedCount > 0 ? ` • ${checkedCount} in cart` : ''}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-[#7A6F64] transition-transform ${
                      isCollapsed ? '-rotate-90' : ''
                    }`}
                  />
                </button>

                {!isCollapsed && (
                  <ul className="divide-y divide-[#F2ECE2]">
                    {group.items.map((item) => (
                      <li
                        key={item.key}
                        className={`px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 transition-colors ${
                          item.inCart && !item.inPantry ? 'bg-[#F8FAF9]' : 'hover:bg-[#FDFBF8]'
                        }`}
                      >
                        {/* Left: Checkbox + Name + Sources */}
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          {!item.inPantry ? (
                            <button
                              onClick={() => toggleCartItem(item.key)}
                              aria-label={`Mark ${item.displayName} in cart`}
                              className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                                item.inCart
                                  ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white'
                                  : 'bg-white border-[#CFC3B4] hover:border-[#2F6B4F]'
                              }`}
                            >
                              {item.inCart && <Check className="w-4 h-4 stroke-[2.5]" />}
                            </button>
                          ) : (
                            <div className="mt-0.5 w-6 h-6 rounded-lg bg-[#FDF6EC] border border-[#F0D9B5] text-[#9A5B13] flex items-center justify-center shrink-0">
                              <Home className="w-3.5 h-3.5" />
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <span
                                className={`text-sm font-bold tabular-nums ${
                                  item.inCart && !item.inPantry
                                    ? 'line-through text-[#9C9084]'
                                    : 'text-[#264638]'
                                }`}
                              >
                                {item.qtyDisplay}
                              </span>
                              <span
                                className={`text-sm font-semibold ${
                                  item.inCart && !item.inPantry
                                    ? 'line-through text-[#9C9084]'
                                    : 'text-[#1F1A17]'
                                }`}
                              >
                                {item.displayName}
                              </span>
                            </div>

                            {/* Provenance pills */}
                            <div className="mt-1 flex flex-wrap gap-1">
                              {item.usedIn.map((src, idx) => (
                                <span
                                  key={idx}
                                  className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-[#F4EFE6] text-[#6A5F55]"
                                >
                                  {src.label}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Right: Cost + Already Have toggle + Delete custom */}
                        <div className="flex items-center gap-2 shrink-0">
                          {item.estimatedCost > 0 && (
                            <span className="hidden sm:inline text-xs font-medium text-[#7A6F64] tabular-nums">
                              ~${item.estimatedCost.toFixed(2)}
                            </span>
                          )}

                          <button
                            onClick={() => toggleTripPantry(item)}
                            title={item.inPantry ? 'Move back to To Buy list' : 'Mark as already in pantry'}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                              item.inPantry
                                ? 'bg-[#FDF6EC] text-[#9A5B13] border-[#F0D9B5] hover:bg-[#FAF0DE]'
                                : 'bg-white text-[#6A5F55] border-[#E7E0D6] hover:bg-[#FAF7F2] hover:text-[#1F1A17]'
                            }`}
                          >
                            <Home className="w-3 h-3" />
                            <span>{item.inPantry ? 'In Pantry' : 'Have'}</span>
                          </button>

                          {item.isCustom && (
                            <button
                              onClick={() => removeCustomGroceryItem(item.customId)}
                              title="Remove custom item"
                              className="p-1.5 rounded-lg text-[#8A7E72] hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
