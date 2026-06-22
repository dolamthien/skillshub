import React, { useState } from 'react';
import { Filter, Eye, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../ui/select';

interface StandardToolbarExtraProps {
  showColFilters: boolean;
  setShowColFilters: (show: boolean) => void;
  visibleCols: Record<string, boolean>;
  setVisibleCols: (cols: Record<string, boolean> | ((prev: Record<string, boolean>) => Record<string, boolean>)) => void;
}

export const StandardToolbarExtra: React.FC<StandardToolbarExtraProps> = ({
  showColFilters,
  setShowColFilters,
  visibleCols,
  setVisibleCols
}) => {
  const toggleCol = (key: string) => {
    setVisibleCols(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const [showVisibilityMenu, setShowVisibilityMenu] = useState(false);

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => setShowColFilters(!showColFilters)}
        className={`flex items-center gap-2 px-3 h-[36px] sm:h-[40px] rounded-xl border transition-all text-sm font-bold shadow-sm ${
          showColFilters 
            ? 'bg-blue-50 border-blue-200 text-blue-600' 
            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
        }`}
        title={showColFilters ? "Hide Column Filters" : "Show Column Filters"}
      >
        <Filter className="w-4 h-4" />
        <span className="hidden lg:inline">{showColFilters ? 'Hide Filters' : 'Column Filters'}</span>
      </button>

      <div className="relative">
        <button
          onClick={() => setShowVisibilityMenu(!showVisibilityMenu)}
          className={`flex items-center gap-2 px-3 h-[36px] sm:h-[40px] bg-white border border-slate-200 text-slate-600 rounded-xl hover:bg-slate-50 transition-all text-sm font-bold shadow-sm ${showVisibilityMenu ? 'bg-slate-100 ring-2 ring-blue-500/10' : ''}`}
          title="Column Visibility"
        >
          <Eye className="w-4 h-4" />
          <span className="hidden lg:inline">Columns</span>
        </button>
        <AnimatePresence>
          {showVisibilityMenu && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowVisibilityMenu(false)} />
              <motion.div 
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                className="absolute right-0 top-full mt-2 w-48 bg-white border border-slate-100 rounded-2xl shadow-xl z-50 overflow-hidden p-1 backdrop-blur-sm"
              >
                {Object.entries(visibleCols).map(([key, visible]) => (
                  <button
                    key={key}
                    onClick={() => toggleCol(key)}
                    className="w-full flex items-center justify-between px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 rounded-xl transition-colors text-left font-medium"
                  >
                    <span className="capitalize">{key.replace(/([A-Z])/g, ' $1')}</span>
                    {visible && <Check className="w-4 h-4 text-blue-600" />}
                  </button>
                ))}
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
