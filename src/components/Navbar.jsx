import React from 'react';
import {
  BookOpen,
  Calculator,
  ChefHat,
  Globe,
  Moon,
  ShoppingBasket,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Wand2,
} from 'lucide-react';
import { useCooking } from '../context/CookingContext';

const TABS = [
  { id: 'plan', label: 'Weekly Plan', icon: Sparkles },
  { id: 'grocery', label: 'Grocery Trip', icon: ShoppingBasket },
  { id: 'catalogue', label: 'Catalogue', icon: BookOpen },
  { id: 'calculator', label: 'Calculator', icon: Calculator },
  { id: 'goals', label: 'Goals & Pantry', icon: SlidersHorizontal },
];

export default function Navbar({ activeTab, setActiveTab, onOpenAdd, onOpenAiCoder, isDark, toggleDark }) {
  const { groceryData, planNutrition, state } = useCooking();
  const remaining = groceryData.stats.remainingCount;

  return (
    <header className="sticky top-0 z-30 bg-[#FAF7F2]/90 backdrop-blur-md border-b border-[#E7E0D6]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <button
          onClick={() => setActiveTab('plan')}
          className="flex items-center gap-2.5 text-left group cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl bg-[#264638] text-[#FAF7F2] flex items-center justify-center shadow-sm group-hover:bg-[#1E382D] transition-colors">
            <ChefHat className="w-5 h-5" />
          </div>
          <div>
            <div className="font-display text-xl font-semibold leading-none tracking-tight text-[#1F1A17]">
              Mise
            </div>
            <div className="text-[11px] font-medium text-[#7A6F64] mt-0.5 hidden sm:block">
              Macro Meal Prep & Grocery
            </div>
          </div>
        </button>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1 bg-[#F2ECE2] p-1 rounded-xl border border-[#E7E0D6]">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer ${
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

        {/* Right Quick Status + New Recipe */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={toggleDark}
            title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            className="flex items-center justify-center w-9 h-9 rounded-xl bg-white hover:bg-[#F2ECE2] text-[#6A5F55] border border-[#E7E0D6] shadow-2xs transition-colors cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setActiveTab('goals')}
            title="Daily Protein & Fiber vs Target"
            className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-[#E7E0D6] text-xs font-medium text-[#544B43] hover:border-[#CFC3B4] transition-colors cursor-pointer tabular-nums"
          >
            <span className="text-[#2F6B4F] font-semibold">
              {planNutrition.daily.protein}/{state.goals.protein}g P
            </span>
            <span className="text-[#D4C8B8]">•</span>
            <span className="text-[#C85A32] font-semibold">
              {planNutrition.daily.fiber}/{state.goals.fiber}g F
            </span>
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
            onClick={() => onOpenAdd('search')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#264638] hover:bg-[#1E382D] text-white text-sm font-medium shadow-xs transition-colors cursor-pointer"
          >
            <Globe className="w-4 h-4" />
            <span className="hidden sm:inline">Add Recipe</span>
            <span className="sm:hidden">Add</span>
          </button>
        </div>
      </div>
    </header>
  );
}
