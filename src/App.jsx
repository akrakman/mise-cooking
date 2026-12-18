import React, { useState, useEffect } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { CookingProvider, useCooking } from './context/CookingContext';
import Navbar from './components/Navbar';
import MobileBottomNav from './components/MobileBottomNav';
import WeeklyPlanView from './components/WeeklyPlanView';
import GroceryTripView from './components/GroceryTripView';
import CatalogueView from './components/CatalogueView';
import CalculatorView from './components/CalculatorView';
import GoalsPantryView from './components/GoalsPantryView';
import RecipeDetailModal from './components/RecipeDetailModal';
import AddRecipeModal from './components/AddRecipeModal';
import AiCoderModal from './components/AiCoderModal';

function MiseShell() {
  const { toast } = useCooking();
  const [activeTab, setActiveTab] = useState('plan');
  const [selectedRecipeState, setSelectedRecipeState] = useState(null);
  const [addModalTab, setAddModalTab] = useState(null); // null | 'search' | 'import'
  const [showAiCoder, setShowAiCoder] = useState(false);
  const [isDark, setIsDark] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('mise-theme') === 'dark' || 
        (!localStorage.getItem('mise-theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
    }
    return false;
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('mise-theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('mise-theme', 'light');
    }
  }, [isDark]);

  const openRecipe = (recipe, servings) => {
    setSelectedRecipeState({ recipe, servings });
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1F1A17] flex flex-col">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenAdd={(tab = 'search') => setAddModalTab(tab)}
        onOpenAiCoder={() => setShowAiCoder(true)}
        isDark={isDark}
        toggleDark={() => setIsDark(!isDark)}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-6 pb-28 md:pb-14">
        {activeTab === 'plan' && (
          <WeeklyPlanView
            onSelectRecipe={openRecipe}
            onGoToGrocery={() => setActiveTab('grocery')}
            onGoToCalculator={() => setActiveTab('calculator')}
            onGoToGoals={() => setActiveTab('goals')}
          />
        )}
        {activeTab === 'grocery' && <GroceryTripView />}
        {activeTab === 'catalogue' && (
          <CatalogueView
            onSelectRecipe={openRecipe}
            onOpenAdd={(tab = 'search') => setAddModalTab(tab)}
          />
        )}
        {activeTab === 'calculator' && (
          <CalculatorView onGoToPlan={() => setActiveTab('plan')} />
        )}
        {activeTab === 'goals' && (
          <GoalsPantryView
            onGoToPlan={() => setActiveTab('plan')}
            onGoToCalculator={() => setActiveTab('calculator')}
          />
        )}
      </main>

      <MobileBottomNav activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Modals */}
      {selectedRecipeState && (
        <RecipeDetailModal
          recipe={selectedRecipeState.recipe}
          initialServings={selectedRecipeState.servings}
          onClose={() => setSelectedRecipeState(null)}
        />
      )}

      {addModalTab && (
        <AddRecipeModal
          initialTab={addModalTab}
          onClose={() => setAddModalTab(null)}
        />
      )}

      {showAiCoder && (
        <AiCoderModal onClose={() => setShowAiCoder(false)} />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-[#1F1A17] text-[#FAF7F2] shadow-lg text-xs font-semibold flex items-center gap-2 border border-white/10">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <CookingProvider>
      <MiseShell />
    </CookingProvider>
  );
}
