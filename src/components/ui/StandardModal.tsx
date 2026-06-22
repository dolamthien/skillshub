import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface StandardModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footerActions?: React.ReactNode;
  footerLeftSlot?: React.ReactNode;
  maxWidthClass?: string;
  bodyClassName?: string;
}

export const StandardModal: React.FC<StandardModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footerActions,
  footerLeftSlot,
  maxWidthClass = 'max-w-2xl',
  bodyClassName = 'p-4 sm:p-5 flex-1 min-h-0 overflow-y-auto bg-white slim-scrollbar'
}) => {
  const { t } = useTranslation();
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] bg-slate-900/40 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-0 z-[120] flex items-center justify-center p-2 sm:p-6 pointer-events-none overflow-hidden"
          >
            <div 
              className={`bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full ${maxWidthClass} flex flex-col pointer-events-auto overflow-hidden max-h-full`}
            >
              {/* Header */}
              <div className="flex justify-between items-center p-3 sm:p-5 border-b border-slate-100 shrink-0 bg-white">
                <div>
                  <h2 className="text-[15px] sm:text-lg font-bold text-slate-800 flex items-center gap-2">{title}</h2>
                  {subtitle && <p className="text-[12px] sm:text-[13px] text-slate-500 mt-0.5">{subtitle}</p>}
                </div>
                <button 
                  onClick={onClose} 
                  className="p-1.5 sm:p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors -my-1"
                  title={t('common.close', 'Close')}
                >
                  <X className="w-5 h-5"/>
                </button>
              </div>

              {/* Body */}
              <div className={bodyClassName}>
                {children}
              </div>

              {/* Footer */}
              {(footerActions || footerLeftSlot) && (
                <div className="p-3 sm:p-5 border-t border-slate-100 bg-slate-50 flex flex-col sm:flex-row justify-between gap-2 sm:gap-3 shrink-0 items-center">
                  <div className="w-full sm:w-auto flex justify-center sm:justify-start">{footerLeftSlot}</div>
                  <div className="w-full sm:w-auto flex justify-stretch sm:justify-end gap-2 items-center">
                    {footerActions}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

