import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../../ui/select';
import { useTranslation } from 'react-i18next';

interface StandardPaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
  onItemsPerPageChange: (count: number) => void;
}

export const StandardPagination: React.FC<StandardPaginationProps> = ({
  currentPage,
  totalPages,
  totalItems,
  itemsPerPage,
  onPageChange,
  onItemsPerPageChange
}) => {
  const { t } = useTranslation();
  if (totalItems === 0) return null;

  return (
    <div className="bg-white sm:bg-white/95 sm:backdrop-blur-md p-2 sm:p-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] sm:pb-3 sm:rounded-t-2xl border-t sm:border-x border-slate-200 shadow-[0_-10px_30px_-15px_rgba(0,0,0,0.1)] sm:shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] text-sm flex flex-row items-center justify-between gap-1 sm:gap-3 w-full">
      <div className="flex items-center gap-1.5 sm:gap-2 text-slate-600 shrink-0 mx-0 sm:mx-0">
        <span className="hidden sm:inline font-medium text-slate-500 text-xs">{t('common.rowsPerPage')}</span>
        <span className="sm:hidden font-medium text-[11px] text-slate-400">{t('common.rowsPerPage').split(' ')[0]}</span>
        <Select value={itemsPerPage.toString()} onValueChange={(v) => onItemsPerPageChange(Number(v))}>
          <SelectTrigger className="h-[32px] sm:h-[36px] w-[60px] sm:w-[70px] px-2 bg-slate-50 border-slate-200 text-slate-700 rounded-xl font-bold outline-none cursor-pointer hover:bg-slate-100 transition-colors focus:ring-2 focus:ring-blue-500/20 text-[11px] sm:text-sm shadow-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent side="top" className="rounded-xl border-slate-200 shadow-xl">
            {[20, 50, 100].map(v => <SelectItem key={v} value={v.toString()} className="rounded-lg">{v}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      
      <div className="hidden sm:block text-center font-medium text-slate-400 whitespace-nowrap text-xs">
        {t('common.showing')} <span className="font-bold text-slate-700">{Math.min(totalItems, (currentPage - 1) * itemsPerPage + 1)}</span> {t('common.to')} <span className="font-bold text-slate-700">{Math.min(totalItems, currentPage * itemsPerPage)}</span> {t('common.of')} <span className="font-bold text-slate-700">{totalItems}</span>
      </div>
      
      <div className="sm:hidden text-center font-medium text-slate-500 text-[11px] px-1 whitespace-nowrap overflow-hidden text-ellipsis">
        <span className="font-bold text-slate-700">{Math.min(totalItems, (currentPage - 1) * itemsPerPage + 1)}-{Math.min(totalItems, currentPage * itemsPerPage)}</span> / {totalItems}
      </div>

      <div className="flex items-center gap-1 shrink-0 mx-0">
        <button 
          onClick={() => onPageChange(Math.max(1, currentPage - 1))} 
          disabled={currentPage === 1} 
          className="h-[32px] sm:h-[40px] px-2 sm:px-3 flex items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-95 text-slate-600 font-medium"
          title={t('common.prev')}
        >
          <ChevronLeft className="w-4 h-4 sm:mr-1"/>
          <span className="hidden sm:inline text-sm">{t('common.prev')}</span>
        </button>
        
        <div className="h-[32px] sm:h-[40px] px-2 sm:px-4 flex items-center bg-slate-50 border border-slate-100 rounded-xl font-bold text-[11px] sm:text-sm text-slate-700 shadow-inner">
          {currentPage} <span className="text-slate-400 mx-0.5 sm:mx-1 font-medium">/</span> {totalPages || 1}
        </div>
        
        <button 
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))} 
          disabled={currentPage === totalPages || totalPages === 0} 
          className="h-[32px] sm:h-[40px] px-2 sm:px-3 flex items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-95 text-slate-600 font-medium"
          title={t('common.next')}
        >
          <span className="hidden sm:inline text-sm">{t('common.next')}</span>
          <ChevronRight className="w-4 h-4 sm:ml-1"/>
        </button>
      </div>
    </div>
  );
};
