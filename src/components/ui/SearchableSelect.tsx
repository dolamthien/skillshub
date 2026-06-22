import React, { useState, useRef, useMemo, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';

// Hook for clicking outside
function useOnClickOutside(ref: React.RefObject<HTMLElement | null>, handler: (event: MouseEvent | TouchEvent) => void) {
  useEffect(() => {
    const listener = (event: MouseEvent | TouchEvent) => {
      if (!ref.current || ref.current.contains(event.target as Node)) {
        return;
      }
      handler(event);
    };
    document.addEventListener('mousedown', listener, true);
    document.addEventListener('touchstart', listener, true);
    return () => {
      document.removeEventListener('mousedown', listener, true);
      document.removeEventListener('touchstart', listener, true);
    };
  }, [ref, handler]);
}

export interface SearchableSelectOption {
  id: string;
  label: string;
  prefix?: string;
  isDefault?: boolean;
}

export interface SearchableSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  buttonWidth?: number | string;
  menuWidth?: number | string;
  className?: string;
}

const Portal = ({ children }: { children: React.ReactNode }) => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);

  if (!mounted) return null;
  return createPortal(children, document.body);
};

export function SearchableSelect({ value, onChange, options, placeholder = "Select...", buttonWidth, menuWidth = 320, className = "" }: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const ref = useRef<HTMLDivElement>(null);
  
  useOnClickOutside(ref, () => setOpen(false));

  useLayoutEffect(() => {
    if (open && ref.current) {
      const updatePosition = () => {
        if (!ref.current) return;
        const rect = ref.current.getBoundingClientRect();
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        const expectedMenuWidth = typeof menuWidth === 'number' ? menuWidth : (menuWidth === '100%' ? rect.width : 320);
        
        const newStyle: React.CSSProperties = {
          position: 'fixed',
          width: typeof menuWidth === 'number' ? `${menuWidth}px` : (menuWidth === '100%' ? `${rect.width}px` : `${expectedMenuWidth}px`),
          maxWidth: 'calc(100vw - 32px)',
          zIndex: 300
        };

        // Horizontal positioning
        if (rect.left + expectedMenuWidth > viewportWidth - 16) {
          newStyle.left = Math.max(16, viewportWidth - expectedMenuWidth - 16);
        } else {
          newStyle.left = rect.left;
        }
        
        // Vertical positioning
        const expectedMenuHeight = 350; 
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
  }, [open, menuWidth]);

  const filteredOptions = useMemo(() => {
    if (!search) return options;
    return options.filter(o => o.label.toLowerCase().includes(search.toLowerCase()) || o.isDefault);
  }, [options, search]);

  const selectedOption = options.find(o => o.id === value);

  return (
    <div className={`relative ${className}`} style={{ width: typeof buttonWidth === 'number' ? `${buttonWidth}px` : buttonWidth }} ref={ref}>
      <button 
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full h-11 flex items-center justify-between px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 hover:bg-slate-50 transition-colors truncate"
      >
        <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="opacity-50 min-w-4 w-4 h-4 ml-2"><polyline points="6 9 12 15 18 9"></polyline></svg>
      </button>

      <AnimatePresence>
        {open && (
          <Portal>
            <motion.div 
              key="searchable-select-dropdown"
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
              className="fixed bg-white border border-slate-200 rounded-2xl shadow-[0_20px_50px_-12px_rgba(0,0,0,0.15)] flex flex-col max-h-[400px] pointer-events-auto overflow-hidden" 
              style={dropdownStyle}
            >
              <div className="p-3 border-b border-slate-100 flex-shrink-0 bg-white">
                <input 
                  autoFocus
                  type="text" 
                  placeholder="Search..." 
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="w-full px-4 py-2 text-sm border border-slate-200 rounded-xl outline-none focus:border-blue-500 bg-slate-50 focus:bg-white transition-all shadow-sm"
                />
              </div>
              <div className="overflow-y-auto flex-1 p-1 bg-white scrollbar-thin max-h-[300px]">
                {filteredOptions.length === 0 ? (
                  <div className="p-3 text-center text-sm text-slate-500">No items found.</div>
                ) : (
                  filteredOptions.map(opt => (
                    <button
                      key={opt.id}
                      onClick={() => {
                        onChange(opt.id);
                        setOpen(false);
                        setSearch('');
                      }}
                      className={`w-full text-left px-4 py-2 text-sm rounded-xl transition-colors break-words flex items-start gap-2 ${value === opt.id ? 'bg-blue-50 text-blue-700 font-bold' : 'hover:bg-slate-100 text-slate-700'}`}
                    >
                      <span className="flex-1">
                        <span className="whitespace-pre text-slate-300 pointer-events-none">{opt.prefix || ''}</span>
                        {opt.label}
                      </span>
                      {value === opt.id && (
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 mt-0.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
                      )}
                    </button>
                  ))
                )}
              </div>
            </motion.div>
          </Portal>
        )}
      </AnimatePresence>
    </div>
  );
}
