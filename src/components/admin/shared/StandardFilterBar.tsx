import React, { useState } from 'react';
import { Search, Filter, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useTranslation } from 'react-i18next';

interface StandardFilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  placeholder?: string;
  children?: React.ReactNode;
}

export const StandardFilterBar: React.FC<StandardFilterBarProps> = ({
  search,
  onSearchChange,
  placeholder,
  children
}) => {
  const { t } = useTranslation();
  const defPlaceholder = placeholder || t('common.search', 'Search...');
  const [showFilters, setShowFilters] = useState(false);

  return (
    <div className="flex flex-col gap-2 relative z-[45]">
      <div className="flex flex-row items-center gap-2 sm:gap-3 bg-white p-2 sm:p-3 rounded-2xl border border-slate-100 shadow-sm relative z-[50]">
        <div className="relative flex-1 group">
          <input
            type="text"
            placeholder={defPlaceholder}
            value={search}
            onChange={e => onSearchChange(e.target.value)}
            className="w-full pl-9 sm:pl-10 pr-3 sm:pr-4 h-11 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all text-sm group-hover:border-slate-300 bg-white font-medium"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-blue-500" />
        </div>
        
        {children && (
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`sm:hidden flex items-center justify-center w-11 h-11 rounded-xl border transition-all ${showFilters ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'}`}
            title={t('common.filter', 'Filter')}
          >
            {showFilters ? <X className="w-4 h-4" /> : <Filter className="w-4 h-4" />}
          </button>
        )}

        <div className="hidden sm:flex items-center gap-2">
          {children}
        </div>
      </div>

      <AnimatePresence>
        {showFilters && children && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="sm:hidden flex flex-col gap-2 p-4 bg-white rounded-2xl border border-slate-100 shadow-xl"
          >
            <div className="flex flex-col gap-3">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
