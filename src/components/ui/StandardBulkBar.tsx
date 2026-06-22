import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, CheckCircle, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const Portal = ({ children }: { children: React.ReactNode }) => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  if (!mounted) return null;
  return createPortal(children, document.body);
};

interface StandardBulkBarProps {
  selectedCount: number;
  onClear: () => void;
  bulkUpdateSlot?: React.ReactNode;
  customActions?: React.ReactNode;
  onUpdate?: () => void;
  onDelete: () => void;
  isActionsOpen?: boolean;
  setIsActionsOpen?: (open: boolean) => void;
  updateLabel?: string;
  deleteLabel?: string;
  isUpdateDisabled?: boolean;
  extraMenuItems?: React.ReactNode;
}

export const StandardBulkBar: React.FC<StandardBulkBarProps> = ({
  selectedCount,
  onClear,
  bulkUpdateSlot,
  customActions,
  onUpdate,
  onDelete,
  isActionsOpen: externalIsActionsOpen,
  setIsActionsOpen: externalSetIsActionsOpen,
  updateLabel,
  deleteLabel,
  isUpdateDisabled = false,
  extraMenuItems
}) => {
  const { t } = useTranslation();
  const defUpdateLabel = updateLabel || t('common.updateSelected', 'Update Selected');
  const defDeleteLabel = deleteLabel || t('common.deleteSelected', 'Delete Selected');
  const [internalIsActionsOpen, setInternalIsActionsOpen] = useState(false);
  const isActionsOpen = externalIsActionsOpen ?? internalIsActionsOpen;
  const setIsActionsOpen = externalSetIsActionsOpen ?? setInternalIsActionsOpen;
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const actionButtonRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (isActionsOpen && actionButtonRef.current) {
      const updatePosition = () => {
        if (!actionButtonRef.current) return;
        const rect = actionButtonRef.current.getBoundingClientRect();
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        const menuWidth = 208; // w-52 = 13rem = 208px
        
        const newStyle: React.CSSProperties = {
          position: 'fixed',
          width: `${menuWidth}px`,
          zIndex: 130
        };

        // Horizontal positioning: try to align right first (default for dropdowns on the right)
        // If aligning right-to-right (right: rect.right) goes off screen on the left, align left-to-left
        if (rect.right - menuWidth < 16) {
          // Too close to left, align left
          newStyle.left = Math.max(16, rect.left);
        } else {
          // Align right
          newStyle.left = rect.right - menuWidth;
        }
        
        // Vertical positioning
        const expectedMenuHeight = 200; 
        if (rect.bottom + expectedMenuHeight > viewportHeight - 16 && rect.top > expectedMenuHeight) {
          // Drop up
          newStyle.bottom = viewportHeight - rect.top + 4;
          newStyle.top = 'auto';
        } else {
          // Drop down
          newStyle.top = rect.bottom + 4;
          newStyle.bottom = 'auto';
        }
        
        setDropdownStyle(newStyle);
      };
      
      updatePosition();
      window.addEventListener('resize', updatePosition);
      window.addEventListener('scroll', updatePosition, true);
      return () => {
        window.removeEventListener('resize', updatePosition);
        window.removeEventListener('scroll', updatePosition, true);
      };
    }
  }, [isActionsOpen]);

  if (selectedCount === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, height: 0, y: -10 }}
      animate={{ opacity: 1, height: 'auto', y: 0, overflow: 'visible' }}
      exit={{ opacity: 0, height: 0, y: -10, overflow: 'hidden' }}
      className="sticky top-[56px] sm:top-[68px] z-[60]"
    >
      <div className="flex flex-col sm:flex-row flex-wrap gap-3 bg-white/95 backdrop-blur-md p-3 rounded-2xl border-[1.5px] border-indigo-500/30 shadow-xl overflow-visible items-center w-full relative">
        <div className="flex items-center gap-3 shrink-0">
          <span className="text-sm font-bold text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-xl border border-indigo-100 shadow-sm">
            {selectedCount} {t('nav.selected', 'selected')}
          </span>
          <button
            type="button"
            onClick={onClear}
            className="text-xs font-bold text-slate-500 hover:text-slate-800 underline underline-offset-4 transition-colors"
          >
            {t('common.clear', 'Clear')}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto md:ml-auto relative justify-between sm:justify-start">
          {bulkUpdateSlot && (
            <div className="relative flex-1 min-w-[200px]">
              {bulkUpdateSlot}
            </div>
          )}

          {customActions && (
            <div className="flex items-center gap-2 flex-1 sm:flex-none w-full sm:w-auto">
              {customActions}
            </div>
          )}

          <div className="h-6 w-[1px] bg-slate-200 shrink-0 hidden sm:block" />

          <div 
            ref={actionButtonRef}
            className="relative shrink-0"
            onMouseEnter={() => setIsActionsOpen(true)}
            onMouseLeave={() => setIsActionsOpen(false)}
          >
            <button
              type="button"
              onClick={() => setIsActionsOpen(!isActionsOpen)}
              className="flex items-center gap-2 px-4 h-[40px] bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all font-bold text-sm shadow-md active:scale-95 shadow-indigo-500/20"
            >
              {t('common.actions', 'Actions')} <ChevronDown className={`w-4 h-4 transition-transform ${isActionsOpen ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
              {isActionsOpen && (
                <Portal>
                  <motion.div
                    initial={{ opacity: 0, y: -8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.98 }}
                    transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
                    className="fixed bg-white border border-slate-200 rounded-2xl shadow-2xl py-2 overflow-hidden"
                    style={dropdownStyle}
                  >
                    {onUpdate && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdate();
                            setIsActionsOpen(false);
                          }}
                          disabled={isUpdateDisabled}
                          className={`w-full flex items-center gap-3 px-4 py-3 text-left text-sm font-bold transition-colors group ${isUpdateDisabled ? 'text-slate-400 cursor-not-allowed' : 'text-slate-700 hover:bg-indigo-50 hover:text-indigo-600'}`}
                        >
                          <CheckCircle className={`w-4 h-4 transition-transform ${isUpdateDisabled ? 'text-slate-300' : 'text-emerald-600 group-hover:scale-110'}`} />
                          {defUpdateLabel}
                        </button>
                        <div className="h-[1px] bg-slate-50 my-1" />
                      </>
                    )}
                    {extraMenuItems}
                    <button
                      type="button"
                      onClick={() => {
                        onDelete();
                        setIsActionsOpen(false);
                      }}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left text-sm font-bold text-red-600 hover:bg-red-50 transition-colors group"
                    >
                      <Trash2 className="w-4 h-4 group-hover:shake" />
                      {defDeleteLabel}
                    </button>
                  </motion.div>
                </Portal>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
