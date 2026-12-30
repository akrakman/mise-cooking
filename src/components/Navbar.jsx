import React from 'react';
import {
  BookOpen,
  ChefHat,
  Moon,
  Plus,
  ShoppingBasket,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Wand2,
} from 'lucide-react';
import { useCooking } from '../context/CookingContext';

const TABS = [
  { id: 'plan', label: 'Plan', icon: Sparkles },
  { id: 'grocery', label: 'Grocery', icon: ShoppingBasket },
  { id: 'catalogue', label: 'Recipes', icon: BookOpen },
];

export default function Navbar({
  activeTab,
  setActiveTab,
  onOpenAdd,
  onOpenSettings,
  onOpenAiCoder,
  isDark,
  toggleDark,
}) {
  const { groceryData } = useCooking();
  const remaining = groceryData.stats.remainingCount;

  return (
    <header className="sticky top-0 z-30 bg-[#FAF7F2]/90 backdrop-blur-md border-b border-[#E7E0D6]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-3">
        {/* Brand */}
        <button
          onClick={() => setActiveTab('plan')}
          className="flex items-center gap-2 text-left group cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-[#264638] text-[#FAF7F2] flex items-center justify-center shadow-xs group-hover:bg-[#1E382D] transition-colors">
            <ChefHat className="w-4 h-4" />
          </div>
          <span className="font-display text-xl font-semibold leading-none tracking-tight text-[#1F1A17]">
            Mise
          </span>
        </button>

        {/* Desktop Nav (3 core tabs) */}
        <nav className="hidden md:flex items-center gap-1 bg-[#F2ECE2] p-1 rounded-xl border border-[#E7E0D6]">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-white text-[#1F1A17] shadow-xs'
                    : 'text-[#6A5F55] hover:text-[#1F1A17]'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-[#2F6B4F]' : ''}`} />
                <span>{tab.label}</span>
                {tab.id === 'grocery' && remaining > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.5 text-[11px] font-semibold rounded-full bg-[#C85A32] text-white tabular-nums leading-none">
                    {remaining}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {onOpenSettings && (
            <button
              onClick={onOpenSettings}
              title="Goals, Gear & Pantry Settings"
              aria-label="Open Settings"
              className="flex items-center justify-center w-9 h-9 rounded-xl bg-white hover:bg-[#F2ECE2] text-[#6A5F55] border border-[#E7E0D6] shadow-2xs transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={toggleDark}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle dark mode"
            className="flex items-center justify-center w-9 h-9 rounded-xl bg-white hover:bg-[#F2ECE2] text-[#6A5F55] border border-[#E7E0D6] shadow-2xs transition-colors cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {onOpenAiCoder && (
            <button
              onClick={onOpenAiCoder}
              title="AI App Studio — Edit & deploy Mise"
              aria-label="Open AI App Studio"
              className="flex items-center justify-center w-9 h-9 rounded-xl bg-white hover:bg-[#F2ECE2] text-[#264638] border border-[#E7E0D6] shadow-2xs transition-colors cursor-pointer"
            >
              <Wand2 className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={onOpenAdd}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#264638] hover:bg-[#1E382D] text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Add Recipe</span>
            <span className="sm:hidden">Add</span>
          </button>
        </div>
      </div>
    </header>
  );
}
