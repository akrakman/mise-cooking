import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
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

export default function SettingsModal({ onClose }) {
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
  const [section, setSection] = useState('goals'); // 'goals' | 'kitchen' | 'pantry'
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
    a.download = 'mise-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded backup JSON');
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
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FAF7F2] w-full sm:max-w-xl max-h-[90vh] rounded-t-3xl sm:rounded-3xl border border-[#E7E0D6] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-white border-b border-[#E7E0D6] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#264638] text-[#FAF7F2] flex items-center justify-center">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1F1A17] leading-tight">
                Goals &amp; Preferences
              </h2>
              <p className="text-xs text-[#7A6F64]">Macros, gear, diet &amp; pantry staples</p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close Settings"
            className="w-8 h-8 rounded-xl flex items-center justify-center text-[#6A5F55] hover:bg-[#F2ECE2] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="px-5 pt-3 bg-white border-b border-[#E7E0D6] flex gap-1.5">
          {[
            { id: 'goals', label: 'Targets' },
            { id: 'kitchen', label: 'Gear & Diet' },
            { id: 'pantry', label: `Pantry (${state.pantryItems.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSection(t.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-t-xl border-b-2 transition-colors cursor-pointer ${
                section === t.id
                  ? 'border-[#264638] text-[#1F1A17]'
                  : 'border-transparent text-[#7A6F64] hover:text-[#1F1A17]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          {section === 'goals' && (
            <>
              {/* Quick Presets */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7A6F64]">
                  Quick Presets
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {GOAL_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => {
                        updateGoals(preset.goals);
                        showToast(`Applied "${preset.name}" targets`);
                      }}
                      className="text-left p-3 rounded-2xl bg-white border border-[#E7E0D6] hover:border-[#2F6B4F] transition-colors cursor-pointer"
                    >
                      <div className="text-xs font-semibold text-[#1F1A17]">{preset.name}</div>
                      <div className="text-[11px] text-[#7A6F64] mt-0.5 tabular-nums">
                        {preset.goals.protein}g P • {preset.goals.fiber}g F • {preset.goals.calories} kcal
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Direct Numeric Inputs */}
              <div className="bg-white rounded-2xl border border-[#E7E0D6] p-4 space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <label className="block">
                    <span className="block text-[11px] font-semibold uppercase text-[#2F6B4F]">
                      Protein (g)
                    </span>
                    <input
                      type="number"
                      min={40}
                      max={300}
                      step={5}
                      value={state.goals.protein}
                      onChange={(e) => updateGoals({ protein: Math.max(20, Number(e.target.value) || 0) })}
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E0D7CA] text-sm font-bold text-[#1F1A17] tabular-nums"
                    />
                  </label>

                  <label className="block">
                    <span className="block text-[11px] font-semibold uppercase text-[#C85A32]">
                      Fiber (g)
                    </span>
                    <input
                      type="number"
                      min={10}
                      max={90}
                      step={2}
                      value={state.goals.fiber}
                      onChange={(e) => updateGoals({ fiber: Math.max(10, Number(e.target.value) || 0) })}
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E0D7CA] text-sm font-bold text-[#1F1A17] tabular-nums"
                    />
                  </label>

                  <label className="block">
                    <span className="block text-[11px] font-semibold uppercase text-[#6A5F55]">
                      Calories
                    </span>
                    <input
                      type="number"
                      min={1200}
                      max={4000}
                      step={50}
                      value={state.goals.calories}
                      onChange={(e) => updateGoals({ calories: Math.max(1000, Number(e.target.value) || 0) })}
                      className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E0D7CA] text-sm font-bold text-[#1F1A17] tabular-nums"
                    />
                  </label>
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#EFE8DC]">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-[#6A5F55]">Plan length</span>
                    <div className="inline-flex rounded-lg bg-[#F2ECE2] p-0.5 text-xs">
                      {[5, 7].map((d) => (
                        <button
                          key={d}
                          onClick={() => updateGoals({ days: d }, true)}
                          className={`px-2.5 py-1 rounded-md cursor-pointer ${
                            state.goals.days === d
                              ? 'bg-white text-[#1F1A17] font-semibold shadow-2xs'
                              : 'text-[#6A5F55]'
                          }`}
                        >
                          {d}d
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-[#6A5F55]">People</span>
                    <div className="inline-flex rounded-lg bg-[#F2ECE2] p-0.5 text-xs">
                      {[1, 2, 3, 4].map((n) => (
                        <button
                          key={n}
                          onClick={() => updateGoals({ householdSize: n }, true)}
                          className={`px-2 py-1 rounded-md cursor-pointer ${
                            state.goals.householdSize === n
                              ? 'bg-white text-[#1F1A17] font-semibold shadow-2xs'
                              : 'text-[#6A5F55]'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {section === 'kitchen' && (
            <>
              {/* Owned Equipment */}
              <div className="bg-white rounded-2xl border border-[#E7E0D6] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#6A5F55]">
                    My Kitchen Equipment
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#544B43] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(state.preferences.onlyOwnedEquipment)}
                      onChange={(e) => updatePreferences({ onlyOwnedEquipment: e.target.checked })}
                      className="accent-[#264638]"
                    />
                    <span>Filter plans by my gear</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {KITCHEN_EQUIPMENT.map((item) => {
                    const owned = ownedEquipment.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        onClick={() => toggleEquipment(item.id)}
                        className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          owned
                            ? 'bg-[#EDF5F0] border-[#2F6B4F] text-[#1F3D2F]'
                            : 'bg-[#FAF7F2] border-[#E7E0D6] text-[#6A5F55]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{item.label}</div>
                          <div className="text-[11px] opacity-75 truncate">{item.detail}</div>
                        </div>
                        {owned && <Check className="w-4 h-4 text-[#2F6B4F] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dietary Preferences */}
              <div className="bg-white rounded-2xl border border-[#E7E0D6] p-4 space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#6A5F55]">
                  Dietary Filters
                </div>
                <div className="flex flex-wrap gap-2">
                  {DIETARY_OPTIONS.map((opt) => {
                    const active = state.preferences.dietary.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        onClick={() => toggleDietaryPref(opt.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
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
              </div>
            </>
          )}

          {section === 'pantry' && (
            <>
              <div className="bg-white rounded-2xl border border-[#E7E0D6] p-4 space-y-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#6A5F55]">
                    Always-in-Pantry (Auto-Skipped on Grocery List)
                  </div>
                </div>

                <form onSubmit={handleAddPantry} className="flex gap-2">
                  <input
                    type="text"
                    value={newPantryItem}
                    onChange={(e) => setNewPantryItem(e.target.value)}
                    placeholder="Add staple (e.g. olive oil, cumin)"
                    className="flex-1 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E0D7CA] text-sm text-[#1F1A17]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#264638] hover:bg-[#1E382D] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </form>

                <div className="flex flex-wrap gap-1.5">
                  {state.pantryItems.map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F5EFE6] text-xs font-medium text-[#4A423A]"
                    >
                      <span>{formatTitleCase(item)}</span>
                      <button
                        onClick={() => removeAlwaysInPantry(item)}
                        className="text-[#8A7E72] hover:text-[#A94438] cursor-pointer"
                        aria-label={`Remove ${item}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Backup / Reset */}
              <div className="bg-white rounded-2xl border border-[#E7E0D6] p-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleExport}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#F2ECE2] border border-[#E7E0D6] text-xs font-semibold text-[#4A423A] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export</span>
                  </button>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF7F2] hover:bg-[#F2ECE2] border border-[#E7E0D6] text-xs font-semibold text-[#4A423A] cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                </div>

                <button
                  onClick={() => {
                    if (window.confirm('Reset all goals, pantry items, and custom recipes to defaults?')) {
                      resetAll();
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#A94438] hover:bg-[#FDF2F0] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Defaults</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-white border-t border-[#E7E0D6] flex items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[#6A5F55] hover:bg-[#F2ECE2] cursor-pointer"
          >
            Done
          </button>
          <button
            onClick={() => {
              generateNewWeek();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C85A32] hover:bg-[#B24D28] text-white text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Apply &amp; Regenerate Week</span>
          </button>
        </div>
      </div>
    </div>
  );
}
