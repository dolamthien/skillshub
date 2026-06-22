import React from 'react';
import { LayoutDashboard, Menu, Table as TableIcon, Wand2, Plus } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../ui/select';
import { useTranslation } from 'react-i18next';

interface StandardToolbarProps {
  viewMode: 'card' | 'list' | 'table';
  setViewMode: (mode: 'card' | 'list' | 'table') => void;
  onSmartImport?: () => void;
  onNewItem?: () => void;
  newItemLabel?: string;
  smartImportLabel?: string;
  extraActions?: React.ReactNode;
  rightActions?: React.ReactNode;
}

export const StandardToolbar: React.FC<StandardToolbarProps> = ({
  viewMode,
  setViewMode,
  onSmartImport,
  onNewItem,
  newItemLabel,
  smartImportLabel,
  extraActions,
  rightActions
}) => {
  const { t } = useTranslation();
  const importLabel = smartImportLabel || t('common.smartImport', 'Smart Import');
  const addLabel = newItemLabel || t('common.add', 'New Item');
  
  return (
    <div className="sticky top-0 z-40 bg-slate-50/90 backdrop-blur-md py-1.5 sm:py-3 -mx-3 px-3 sm:-mx-4 sm:px-4 border-b border-slate-200/50 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
      <div className="flex-1 min-w-0 pr-2">
        {extraActions}
      </div>
      
      <div className="flex items-center justify-end gap-2 shrink-0">
        <Select value={viewMode} onValueChange={(v: 'table' | 'card' | 'list') => setViewMode(v)}>
        <SelectTrigger className="w-auto h-[36px] sm:h-[40px] bg-white border-slate-200 transition-colors hover:bg-slate-50 [&_.view-mode-text]:hidden sm:[&_.view-mode-text]:inline sm:px-3 px-2 justify-center rounded-xl shadow-sm gap-1 text-sm font-medium">
          <SelectValue placeholder="View" />
        </SelectTrigger>
        <SelectContent className="rounded-xl shadow-xl">
          <SelectItem value="card" className="rounded-lg">
            <div className="flex items-center gap-2"><LayoutDashboard className="w-4 h-4" /> <span className="view-mode-text">{t('common.card')}</span></div>
          </SelectItem>
          <SelectItem value="list" className="rounded-lg">
            <div className="flex items-center gap-2"><Menu className="w-4 h-4" /> <span className="view-mode-text">{t('common.list')}</span></div>
          </SelectItem>
          <SelectItem value="table" className="rounded-lg">
            <div className="flex items-center gap-2"><TableIcon className="w-4 h-4" /> <span className="view-mode-text">{t('common.table')}</span></div>
          </SelectItem>
        </SelectContent>
      </Select>

      {rightActions}

      {onSmartImport && (
        <button
          type="button"
          onClick={onSmartImport}
          className="flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 h-[36px] sm:h-[40px] bg-gradient-to-r from-purple-500 to-indigo-600 text-white rounded-xl hover:from-purple-600 hover:to-indigo-700 transition-all font-bold text-xs sm:text-sm shadow-lg shadow-purple-500/20 whitespace-nowrap active:scale-95 group"
          title={importLabel}
        >
          <Wand2 className="w-4 h-4 shrink-0 group-hover:rotate-12 transition-transform" />
          <span className="hidden sm:inline">{importLabel}</span>
          <span className="hidden max-[639px]:inline">Smart</span>
        </button>
      )}
      
      {onNewItem && (
        <button
          type="button"
          onClick={onNewItem}
          className="flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 h-[36px] sm:h-[40px] bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all font-bold text-xs sm:text-sm shadow-lg shadow-blue-500/20 whitespace-nowrap active:scale-95"
          title={addLabel}
        >
          <Plus className="w-4 h-4 shrink-0 transition-transform group-hover:rotate-90" />
          <span className="hidden sm:inline">{addLabel}</span>
          <span className="hidden max-[639px]:inline"><Plus className="w-4 h-4" /></span>
        </button>
      )}
      </div>
    </div>
  );
};

