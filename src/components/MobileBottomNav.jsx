import React from 'react';
import { BookOpen, Calculator, ShoppingBasket, SlidersHorizontal, Sparkles } from 'lucide-react';
import { useCooking } from '../context/CookingContext';

const ITEMS = [
  { id: 'plan', label: 'Plan', icon: Sparkles },
  { id: 'grocery', label: 'Grocery', icon: ShoppingBasket },
  { id: 'catalogue', label: 'Recipes', icon: BookOpen },
  { id: 'calculator', label: 'TDEE', icon: Calculator },
  { id: 'goals', label: 'Goals', icon: SlidersHorizontal },
];

export default function MobileBottomNav({ activeTab, setActiveTab }) {
  const { groceryData } = useCooking();
  const remaining = groceryData.stats.remainingCount;

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E7E0D6] pb-safe">
      <div className="grid grid-cols-5 px-1 pt-2 pb-1">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`relative flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl transition-colors cursor-pointer ${
                active ? 'text-[#264638]' : 'text-[#7A6F64]'
              }`}
            >
              <div className="relative">
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                {item.id === 'grocery' && remaining > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center text-[10px] font-bold rounded-full bg-[#C85A32] text-white tabular-nums">
                    {remaining}
                  </span>
                )}
              </div>
              <span className={`text-[11px] ${active ? 'font-semibold' : 'font-medium'}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
